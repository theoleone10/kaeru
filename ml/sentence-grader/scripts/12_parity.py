"""Core ML parity gate and candidate selection (spec 7.11; macOS only).

Usage: python scripts/12_parity.py --handoff out/<run>/handoff --version <v>
"""
import argparse, hashlib, json, shutil, sys, time
from pathlib import Path
import coremltools as ct
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.grader import MAX_LEN, TYPES  # noqa: E402

MAX_LOGIT_DIFF = 0.02  # reported only, see compare_logits
MIN_VERDICT_AGREE = 0.999
MIN_TYPE_AGREE = 0.995


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def hash_package(pkg_dir):
    # Spec section 8 requires sha256 per shipped file; for .mlpackage bundles we record both a
    # deterministic tree hash (over sorted relative path + file sha256) and per-member hashes.
    members, tree, total = {}, hashlib.sha256(), 0
    for p in sorted(x for x in pkg_dir.rglob("*") if x.is_file()):
        rel = p.relative_to(pkg_dir).as_posix()
        digest, size = sha256_file(p), p.stat().st_size
        members[rel] = {"sha256": digest, "bytes": size}
        tree.update(f"{rel}\0{digest}\n".encode("utf-8"))
        total += size
    return {"sha256": tree.hexdigest(), "bytes": total, "members": members}


def compare_logits(ref_p, ref_err, got_p, got_err, temperature=1.0):
    assert temperature > 0, f"temperature must be > 0, got {temperature}"
    ref_p = np.asarray(ref_p, dtype=np.float32).reshape(-1)
    got_p = np.asarray(got_p, dtype=np.float32).reshape(-1)
    ref_err = np.asarray(ref_err, dtype=np.float32).reshape(len(ref_p), len(TYPES))
    got_err = np.asarray(got_err, dtype=np.float32).reshape(len(ref_p), len(TYPES))

    finite = bool(
        np.all(np.isfinite(got_p))
        and np.all(np.isfinite(got_err))
        and np.all(np.isfinite(ref_p))
        and np.all(np.isfinite(ref_err))
    )
    if finite and len(ref_p):
        max_diff_p = float(np.max(np.abs(got_p - ref_p)))
        max_diff_err = float(np.max(np.abs(got_err - ref_err)))
        max_abs_diff = max(max_diff_p, max_diff_err)
    else:
        max_diff_p = max_diff_err = max_abs_diff = None

    ref_ok = (ref_p / temperature) > 0.0
    got_ok = (got_p / temperature) > 0.0
    verdict_agree = float(np.mean(ref_ok == got_ok)) if len(ref_p) else 1.0

    wrong = ~ref_ok
    n_wrong = int(np.sum(wrong))
    if n_wrong:
        type_agree = float(np.mean(np.argmax(ref_err[wrong], axis=-1) == np.argmax(got_err[wrong], axis=-1)))
    else:
        type_agree = 1.0

    # Raw logit diff is reported but doesn't gate: int8 moves logits by ~1 while giving the same answers,
    # and the selected package still has to pass the full release gate in 13_evaluate.py (DECISIONS 2026-12-08).
    passed = bool(
        finite
        and max_abs_diff is not None
        and verdict_agree >= MIN_VERDICT_AGREE
        and type_agree >= MIN_TYPE_AGREE
    )
    return {
        "n_rows": int(len(ref_p)),
        "n_incorrect": n_wrong,
        "finite": finite,
        "max_abs_diff": round(max_abs_diff, 6) if max_abs_diff is not None else None,
        "max_diff_p_logit": round(max_diff_p, 6) if max_diff_p is not None else None,
        "max_diff_err_logits": round(max_diff_err, 6) if max_diff_err is not None else None,
        "verdict_agreement": round(verdict_agree, 6),
        "error_type_agreement": round(type_agree, 6),
        "passed": passed,
    }


def predict_coreml(pkg_path, input_ids, attention_mask):
    ml = ct.models.MLModel(str(pkg_path), compute_units=ct.ComputeUnit.ALL)
    n = len(input_ids)
    got_p = np.empty(n, dtype=np.float32)
    got_err = np.empty((n, len(TYPES)), dtype=np.float32)
    for i in range(n):
        out = ml.predict({
            "input_ids": input_ids[i : i + 1],
            "attention_mask": attention_mask[i : i + 1],
        })
        got_p[i] = float(np.asarray(out["p_logit"]).reshape(-1)[0])
        got_err[i] = np.asarray(out["err_logits"], dtype=np.float32).reshape(len(TYPES))
    return got_p, got_err


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--handoff", required=True)
    a.add_argument("--version", required=True)
    a = a.parse_args()

    if sys.platform != "darwin":
        sys.exit(f"12_parity.py requires macOS to run Core ML predictions (got {sys.platform})")

    handoff = Path(a.handoff)
    if not handoff.exists() and (ROOT / a.handoff).exists():
        handoff = ROOT / a.handoff
    out_dir = ROOT / "out" / a.version
    cand_dir = out_dir / "candidates"
    candidates = [
        (name, cand_dir / f"{name}.mlpackage")
        for name in ("int8-block32", "int8-channel", "int8-block32-keep", "fp16-mixed", "fp32")
        if (cand_dir / f"{name}.mlpackage").exists()
    ]
    if not candidates:
        sys.exit(f"No candidate .mlpackage files found in {cand_dir}")

    thresholds = json.loads((handoff / "thresholds.json").read_text(encoding="utf-8"))
    temperature = float(thresholds["temperature"])
    with np.load(handoff / "parity_inputs.npz") as npz:
        input_ids = np.ascontiguousarray(npz["input_ids"], dtype=np.int32)
        attention_mask = np.ascontiguousarray(npz["attention_mask"], dtype=np.int32)
        ref_p = np.asarray(npz["p_logit"], dtype=np.float32).reshape(-1)
        ref_err = np.asarray(npz["err_logits"], dtype=np.float32)
    assert len(input_ids) > 0, "parity_inputs.npz is empty"
    assert input_ids.shape == (len(ref_p), MAX_LEN), f"unexpected input_ids shape {input_ids.shape}"
    assert attention_mask.shape == input_ids.shape, f"unexpected attention_mask shape {attention_mask.shape}"
    assert ref_err.shape == (len(ref_p), len(TYPES)), f"unexpected err_logits shape {ref_err.shape}"

    results, picked = {}, None
    for name, pkg_path in candidates:
        t0 = time.time()
        got_p, got_err = predict_coreml(pkg_path, input_ids, attention_mask)
        stats = compare_logits(ref_p, ref_err, got_p, got_err, temperature=temperature)
        stats["bytes"] = sum(p.stat().st_size for p in pkg_path.rglob("*") if p.is_file())
        stats["seconds"] = round(time.time() - t0, 2)
        results[name] = stats
        print(json.dumps({"candidate": name, **stats}), flush=True)
        if picked is None and stats["passed"]:
            picked = name

    report = {
        "version": a.version,
        "selected": picked,
        "passed": picked is not None,
        "thresholds": {
            "max_abs_diff": MAX_LOGIT_DIFF,
            "min_verdict_agreement": MIN_VERDICT_AGREE,
            "min_error_type_agreement": MIN_TYPE_AGREE,
        },
        "candidates": results,
    }
    (out_dir / "parity.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    shipped_pkg = out_dir / "KaeruGrader.mlpackage"
    if picked is None:
        if shipped_pkg.exists():
            shutil.rmtree(shipped_pkg)
        summary = ", ".join(
            f"{k}(diff={v['max_abs_diff']}, verdict={v['verdict_agreement']}, type={v['error_type_agreement']})"
            for k, v in results.items()
        )
        sys.exit(f"Parity gate failed for all candidates: {summary}")

    if shipped_pkg.exists():
        shutil.rmtree(shipped_pkg)
    shutil.copytree(cand_dir / f"{picked}.mlpackage", shipped_pkg)

    manifest_path = out_dir / "manifest.json"
    tok_path = out_dir / "tokenizer.json"
    if not manifest_path.exists():
        sys.exit(f"Missing draft manifest.json in {out_dir}; run 11_convert.py first")
    if not tok_path.exists():
        sys.exit(f"Missing tokenizer.json in {out_dir}; run 11_convert.py first")

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["precision"] = picked
    manifest["files"] = {
        "KaeruGrader.mlpackage": hash_package(shipped_pkg),
        "tokenizer.json": {"sha256": sha256_file(tok_path), "bytes": tok_path.stat().st_size},
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"selected {picked} -> {shipped_pkg} and updated {manifest_path}", flush=True)


if __name__ == "__main__":
    main()
