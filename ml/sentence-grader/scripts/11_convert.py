"""Convert a handoff checkpoint to Core ML fp32 and int8 candidates (spec 7.11).

Usage: python scripts/11_convert.py --handoff out/<run>/handoff [--version <v>] [--int8]
"""
import argparse, hashlib, json, shutil, sys
from pathlib import Path
import coremltools as ct
from coremltools.optimize import coreml as cto_coreml
import numpy as np
import torch
from safetensors.torch import load_file
from torch import nn
from transformers import AutoConfig, AutoModel

ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from src.grader import Grader, MAX_LEN, MODELS, TYPES  # noqa: E402


class TraceWrapper(nn.Module):
    """Cast Core ML int32 inputs to int64 for PyTorch embeddings."""

    def __init__(self, grader):
        super().__init__()
        self.grader = grader

    def forward(self, input_ids, attention_mask):
        return self.grader(input_ids.to(torch.long), attention_mask.to(torch.long))


def load_grader(handoff, run):
    size = run["size"]
    default_model, default_rev = MODELS.get(size, (None, None))
    model_name = run.get("model") or default_model
    revision = run.get("revision") if "revision" in run else default_rev
    # Build from config only so we don't download base weights before loading model.safetensors.
    if (handoff / "config.json").exists():
        cfg = AutoConfig.from_pretrained(handoff)
    else:
        kw = {"revision": revision} if revision else {}
        cfg = AutoConfig.from_pretrained(model_name, **kw)
    if hasattr(cfg, "reference_compile"):
        cfg.reference_compile = False
    enc = AutoModel.from_config(cfg, attn_implementation="sdpa")
    model = Grader(enc=enc)
    model.load_state_dict(load_file(str(handoff / "model.safetensors"), device="cpu"))
    return model.float().eval()


def read_min_app_version(repo_root):
    # Spec section 8 requires minAppVersion; default to app.json's expo.version.
    app_json = repo_root / "app.json"
    if not app_json.exists():
        return "1.0.0"
    return json.loads(app_json.read_text(encoding="utf-8")).get("expo", {}).get("version", "1.0.0")


def compute_content_hash(repo_root):
    # Spec section 8 requires contentHash without fixing its formula; hash bundled grammar & sentence JSON files.
    content = repo_root / "content"
    paths = sorted(
        p for p in [*content.glob("n*.json"), *(content / "sentences").glob("*.json")]
        if not p.name.endswith(".schema.json")
    )
    if not paths:
        return None
    h = hashlib.sha256()
    for p in paths:
        h.update(p.relative_to(content).as_posix().encode("utf-8") + b"\0")
        h.update(p.read_bytes())
    return h.hexdigest()


def build_draft_manifest(version, run, thresholds):
    # Fields follow spec sections 7.11 and 8; sha256/bytes/precision are filled by 12_parity.py after selection.
    return {
        "version": version,
        "run": run["run"],
        "size": run["size"],
        "precision": None,
        "maxLen": MAX_LEN,
        "errorTypes": list(TYPES),
        "temperature": thresholds["temperature"],
        "thresholds": {
            "global": thresholds["global"],
            "per_level": thresholds["per_level"],
        },
        "minAppVersion": read_min_app_version(REPO_ROOT),
        "contentHash": compute_content_hash(REPO_ROOT),
        "files": {
            "KaeruGrader.mlpackage": {"sha256": None, "bytes": None},
            "tokenizer.json": {"sha256": None, "bytes": None},
        },
    }


def find_keep_fp32_ops(mlmodel):
    keep = set()
    main_fn = mlmodel._mil_program.functions["main"]
    for op in main_fn.operations:
        op_name = op.name or ""
        out_names = [v.name for v in op.outputs if getattr(v, "name", None)]
        matched_name = any(
            tok in n.lower()
            for n in (op_name, *out_names)
            for tok in ("embed", "ok", "err")
        )
        if op.op_type == "gather" or matched_name:
            if op_name:
                keep.add(op_name)
            keep.update(out_names)
            if op.op_type == "const":
                for out in op.outputs:
                    for child in getattr(out, "child_ops", ()):
                        if child.name:
                            keep.add(child.name)
            elif op.op_type in ("gather", "linear"):
                for inp in op.inputs.values():
                    inp_op = getattr(inp, "op", None)
                    if inp_op is not None and inp_op.op_type == "const":
                        if inp_op.name:
                            keep.add(inp_op.name)
                        keep.update(v.name for v in inp_op.outputs if getattr(v, "name", None))
    return sorted(keep)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--handoff", required=True)
    a.add_argument("--version", default=None)
    # int8 weights are 4x smaller but ran slower per check on the owner's iPhone (DECISIONS 2026-12-08), so opt-in
    a.add_argument("--int8", action="store_true")
    a = a.parse_args()

    handoff = Path(a.handoff)
    if not handoff.exists() and (ROOT / a.handoff).exists():
        handoff = ROOT / a.handoff
    run = json.loads((handoff / "run.json").read_text(encoding="utf-8"))
    thresholds = json.loads((handoff / "thresholds.json").read_text(encoding="utf-8"))
    tok_src = handoff / "tokenizer.json"
    if not tok_src.exists():
        sys.exit(f"Missing tokenizer.json in {handoff}")

    version = a.version or run["run"]
    out_dir = ROOT / "out" / version
    cand_dir = out_dir / "candidates"
    if cand_dir.exists():
        shutil.rmtree(cand_dir)
    cand_dir.mkdir(parents=True, exist_ok=True)
    shipped_pkg = out_dir / "KaeruGrader.mlpackage"
    if shipped_pkg.exists():
        shutil.rmtree(shipped_pkg)

    model = load_grader(handoff, run)
    # Include both attended (1) and padded (0) tokens so tracing keeps the real attention-mask path.
    example_ids = torch.zeros((1, MAX_LEN), dtype=torch.int32)
    example_mask = torch.zeros((1, MAX_LEN), dtype=torch.int32)
    example_ids[:, :16] = 1
    example_mask[:, :16] = 1
    with torch.no_grad():
        traced = torch.jit.trace(TraceWrapper(model), (example_ids, example_mask))

    def convert(precision):
        return ct.convert(
            traced,
            inputs=[
                ct.TensorType(name="input_ids", shape=(1, MAX_LEN), dtype=np.int32),
                ct.TensorType(name="attention_mask", shape=(1, MAX_LEN), dtype=np.int32),
            ],
            outputs=[
                ct.TensorType(name="p_logit", dtype=np.float32),
                ct.TensorType(name="err_logits", dtype=np.float32),
            ],
            compute_precision=precision,
            minimum_deployment_target=ct.target.iOS16,
            convert_to="mlprogram",
        )

    mlmodel = convert(ct.precision.FLOAT32)
    fp32_path = cand_dir / "fp32.mlpackage"
    mlmodel.save(str(fp32_path))
    print(f"saved {fp32_path}", flush=True)
    # Plain fp16 overflowed on r4 (non-finite logits). Only the weight-heavy ops (projections, embedding lookup) go
    # to fp16, which carries nearly all the size saving; softmax, layer norm and the attention mask stay fp32.
    fp16_ops = {"linear", "gather"}
    mixed_path = cand_dir / "fp16-mixed.mlpackage"
    convert(ct.transform.FP16ComputePrecision(op_selector=lambda op: op.op_type in fp16_ops)).save(str(mixed_path))
    print(f"saved {mixed_path}", flush=True)

    if a.int8:
        # per_block may need iOS18
        def make_block32_cfg():
            return cto_coreml.OptimizationConfig(
                global_config=cto_coreml.OpLinearQuantizerConfig(
                    mode="linear_symmetric", dtype="int8", granularity="per_block", block_size=32
                )
            )

        def make_channel_cfg():
            return cto_coreml.OptimizationConfig(
                global_config=cto_coreml.OpLinearQuantizerConfig(
                    mode="linear_symmetric", dtype="int8", granularity="per_channel"
                )
            )

        def make_block32_keep_cfg():
            keep_ops = find_keep_fp32_ops(mlmodel)
            print(f"int8-block32-keep: keeping full precision for ops: {keep_ops}", flush=True)
            return cto_coreml.OptimizationConfig(
                global_config=cto_coreml.OpLinearQuantizerConfig(
                    mode="linear_symmetric", dtype="int8", granularity="per_block", block_size=32
                ),
                op_type_configs={"gather": None},
                op_name_configs={name: None for name in keep_ops},
            )

        int8_candidates = [
            ("int8-block32", make_block32_cfg),
            ("int8-channel", make_channel_cfg),
            ("int8-block32-keep", make_block32_keep_cfg),
        ]
        for name, build_cfg in int8_candidates:
            out_path = cand_dir / f"{name}.mlpackage"
            try:
                q_model = cto_coreml.linear_quantize_weights(mlmodel, config=build_cfg())
                q_model.save(str(out_path))
                print(f"saved {out_path}", flush=True)
            except Exception as exc:
                if out_path.exists():
                    shutil.rmtree(out_path)
                print(f"warning: {name} weight quantization failed ({exc}); skipping", file=sys.stderr, flush=True)

    shutil.copy2(tok_src, out_dir / "tokenizer.json")
    manifest = build_draft_manifest(version, run, thresholds)
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"wrote draft manifest and tokenizer.json to {out_dir}", flush=True)


if __name__ == "__main__":
    main()
