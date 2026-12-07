"""Export handoff bundle for macOS Core ML conversion and optionally upload to GitHub pre-release grader-handoff-<run> (spec 7.8). Usage: python scripts/10b_export.py --run r1 [--upload] [--batch 64]"""
import argparse, json, shutil, subprocess, sys
from pathlib import Path
import numpy as np
from safetensors.torch import save_file
import torch
from transformers import AutoTokenizer

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.grader import Grader, MAX_LEN, TYPES, input_text, read_jsonl  # noqa: E402

PARITY_ROWS = 2000


def upload_handoff(handoff_dir, run):
    files = sorted(p for p in Path(handoff_dir).iterdir() if p.is_file())
    if not files:
        raise SystemExit(f"No files found in {handoff_dir}")
    tag = f"grader-handoff-{run}"
    view = subprocess.run(
        ["gh", "release", "view", tag],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if view.returncode != 0:
        subprocess.run(
            [
                "gh", "release", "create", tag,
                "--prerelease",
                "--title", f"Grader handoff {run}",
                "--notes", "Training handoff for the Core ML conversion workflow; not an app model.",
            ],
            check=True,
        )
    subprocess.run(
        ["gh", "release", "upload", tag, *(str(p) for p in files), "--clobber"],
        check=True,
    )
    total_mb = sum(p.stat().st_size for p in files) / 1e6
    print(f"uploaded {len(files)} files ({total_mb:.2f} MB) to GitHub release {tag}")


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--run", required=True)
    a.add_argument("--upload", action="store_true")
    a.add_argument("--batch", type=int, default=64)
    a = a.parse_args()

    if a.upload and shutil.which("gh") is None:
        raise SystemExit("Missing 'gh' CLI on PATH (required for --upload)")

    out = ROOT / "out" / a.run
    best = out / "best"
    model_pt = best / "model.pt"
    run_json = out / "run.json"
    thresholds_json = out / "thresholds.json"
    for req_path, hint in [
        (run_json, f"run scripts/09_train.py --run {a.run} first"),
        (model_pt, f"run scripts/09_train.py --run {a.run} first"),
        (thresholds_json, f"run scripts/10_calibrate.py --run {a.run} first"),
    ]:
        if not req_path.is_file():
            raise SystemExit(f"Missing {req_path}; {hint}")

    handoff = out / "handoff"
    handoff.mkdir(parents=True, exist_ok=True)

    state = torch.load(model_pt, map_location="cpu", weights_only=True)
    save_file({k: v.detach().cpu().contiguous().clone() for k, v in state.items()}, str(handoff / "model.safetensors"))

    for path in sorted(best.iterdir()):
        if path.is_file() and path.name != "model.pt":
            shutil.copy2(path, handoff / path.name)
    shutil.copy2(run_json, handoff / "run.json")
    shutil.copy2(thresholds_json, handoff / "thresholds.json")

    cards = {c["point_id"]: c for c in read_jsonl(ROOT / "data" / "cards.jsonl")}
    val = read_jsonl(ROOT / "data" / "val.jsonl")
    assert val, "data/val.jsonl is empty"

    tok = AutoTokenizer.from_pretrained(best)
    texts = [input_text(cards[r["point_id"]], r["text"], tok.sep_token) for r in val]
    enc = tok(texts, padding="max_length", truncation=True, max_length=MAX_LEN, return_tensors="np")
    input_ids = enc["input_ids"].astype(np.int32)
    attention_mask = enc["attention_mask"].astype(np.int32)
    label = np.array([1 if r["label"] == "correct" else 0 for r in val], dtype=np.int8)
    error_type = np.array(
        [-1 if r["label"] == "correct" or not r.get("error_type") else TYPES.index(r["error_type"]) for r in val],
        dtype=np.int8,
    )
    level = np.array([r["level"] for r in val], dtype=str)
    source = np.array([r["source"] for r in val], dtype=str)

    np.savez_compressed(
        handoff / "val_inputs.npz",
        input_ids=input_ids,
        attention_mask=attention_mask,
        label=label,
        error_type=error_type,
        level=level,
        source=source,
    )

    p_ids = input_ids[:PARITY_ROWS]
    p_mask = attention_mask[:PARITY_ROWS]
    run_info = json.loads(run_json.read_text(encoding="utf-8"))
    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cuda":
        torch.backends.cuda.matmul.allow_tf32 = False
    model = Grader(run_info["size"], model=run_info.get("model"), revision=run_info.get("revision"))
    model.load_state_dict(state)
    model.float().to(device).eval()

    p_logits, err_logits = [], []
    with torch.no_grad():
        for i in range(0, len(p_ids), a.batch):
            ids = torch.from_numpy(p_ids[i:i + a.batch]).to(device=device, dtype=torch.long)
            mask = torch.from_numpy(p_mask[i:i + a.batch]).to(device=device, dtype=torch.long)
            p_out, err_out = model(ids, mask)
            p_logits.append(p_out.float().cpu().numpy())
            err_logits.append(err_out.float().cpu().numpy())

    np.savez_compressed(
        handoff / "parity_inputs.npz",
        input_ids=p_ids,
        attention_mask=p_mask,
        p_logit=np.concatenate(p_logits, axis=0).astype(np.float32),
        err_logits=np.concatenate(err_logits, axis=0).astype(np.float32),
    )
    print(f"wrote handoff bundle to {handoff} ({len(val)} val rows, {len(p_ids)} parity rows)")

    if a.upload:
        upload_handoff(handoff, a.run)


if __name__ == "__main__":
    main()
