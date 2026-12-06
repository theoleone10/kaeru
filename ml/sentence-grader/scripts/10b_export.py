"""Export handoff bundle for macOS Core ML conversion and optionally upload to Supabase (spec 7.8). Usage: python scripts/10b_export.py --run r1 [--upload] [--batch 64]"""
import argparse, hashlib, json, os, shutil, sys, urllib.error, urllib.parse, urllib.request
from pathlib import Path
import numpy as np
from safetensors.torch import save_file
import torch
from transformers import AutoTokenizer

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.grader import Grader, MAX_LEN, TYPES, input_text, read_jsonl  # noqa: E402

PARITY_ROWS = 2000
BUCKET = "grader-handoff"
CHUNK_BYTES = 45 * 1024 * 1024  # Supabase free plan caps uploads at 50 MB per file


def supabase_config():
    url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_KEY", "").strip()
    missing = [name for name, val in [("SUPABASE_URL", url), ("SUPABASE_SERVICE_KEY", key)] if not val]
    if missing:
        raise SystemExit(f"Missing required environment variable(s) for --upload: {', '.join(missing)}")
    return url, key


def upload_file(base_url, key, object_name, data, ctype):
    obj = f"{BUCKET}/" + "/".join(urllib.parse.quote(part, safe="") for part in object_name.split("/"))
    req = urllib.request.Request(
        f"{base_url}/storage/v1/object/{obj}",
        data=data,
        method="POST",
        headers={
            "Authorization": f"Bearer {key}",
            "x-upsert": "true",
            "Content-Type": ctype,
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=600) as resp:
            resp.read()
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        raise SystemExit(f"Upload failed for {object_name} (HTTP {e.code}): {body}") from None
    print(f"uploaded {BUCKET}/{object_name} ({len(data) / 1e6:.2f} MB)")


def upload_handoff(handoff_dir, run):
    base_url, key = supabase_config()
    chunks = {}
    for path in sorted(p for p in Path(handoff_dir).iterdir() if p.is_file()):
        ctype = "application/json" if path.suffix == ".json" else "application/octet-stream"
        if path.stat().st_size <= CHUNK_BYTES:
            upload_file(base_url, key, f"{run}/{path.name}", path.read_bytes(), ctype)
            continue
        sha, total, n = hashlib.sha256(), 0, 0
        with open(path, "rb") as f:
            while data := f.read(CHUNK_BYTES):
                sha.update(data)
                total += len(data)
                upload_file(base_url, key, f"{run}/{path.name}.part{n:03d}", data, ctype)
                n += 1
        chunks[path.name] = {"parts": n, "bytes": total, "sha256": sha.hexdigest()}
    upload_file(base_url, key, f"{run}/chunks.json", json.dumps(chunks, indent=2).encode(), "application/json")


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--run", required=True)
    a.add_argument("--upload", action="store_true")
    a.add_argument("--batch", type=int, default=64)
    a = a.parse_args()

    if a.upload:
        supabase_config()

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
