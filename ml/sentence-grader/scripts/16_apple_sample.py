"""Draw a deterministic stratified validation + junk sample and score it with our PyTorch grader.

Writes two files under ml/sentence-grader/apple-eval/ (by default) so the macOS
FoundationModels CLI and stdlib-only report script need nothing else:
  - sample.jsonl: id, text, point_id, level, title, meaning, target_forms, structure, label, error_type
  - ours.jsonl:   id, verdict, error_type, p

Usage (Windows, from repo root or ml/sentence-grader):
  ml/sentence-grader/.venv/Scripts/python.exe ml/sentence-grader/scripts/16_apple_sample.py ^
      --handoff out/<run>/handoff [--n 1000] [--junk-n 150] [--seed 42]
"""
import argparse
import importlib
import json
import random
import sys
from collections import Counter
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.grader import LEVELS, TYPES, read_jsonl  # noqa: E402

_eval13 = importlib.import_module("scripts.13_evaluate")

VERDICT_MAP = {
    "accept": "correct",
    "reject": "incorrect",
    "unsure": "unsure",
}


def row_level(row, cards=None):
    lv = row.get("level")
    if lv:
        return str(lv).upper()
    if cards and row.get("point_id") in cards and cards[row["point_id"]].get("level"):
        return str(cards[row["point_id"]]["level"]).upper()
    return str(row["point_id"]).split("-")[0].upper()


def short_structure(structure, max_items=3, max_chars=120):
    if structure is None:
        return ""
    if isinstance(structure, str):
        text = " ".join(structure.split())
    else:
        parts = [" ".join(str(x).split()) for x in structure if str(x).strip()]
        text = " / ".join(parts[:max_items])
    if len(text) > max_chars:
        text = text[: max_chars - 1].rstrip() + "…"
    return text


def _level_order(keys):
    return [lv for lv in LEVELS if lv in keys] + sorted(lv for lv in keys if lv not in LEVELS)


def _error_type_order(keys):
    return [t for t in TYPES if t in keys] + sorted(t for t in keys if t not in TYPES)


def _allocate_waterfill(capacities, target, order):
    alloc = {k: 0 for k in order}
    remaining = min(max(0, int(target)), sum(capacities.get(k, 0) for k in order))
    while remaining > 0:
        active = [k for k in order if alloc[k] < capacities.get(k, 0)]
        if not active:
            break
        step = max(1, remaining // len(active))
        progressed = False
        for k in active:
            if remaining <= 0:
                break
            room = capacities[k] - alloc[k]
            take = min(step, room, remaining)
            if take > 0:
                alloc[k] += take
                remaining -= take
                progressed = True
        if not progressed:
            break
    return alloc


def _take_random(rows, count, rng):
    if count <= 0 or not rows:
        return []
    pool = sorted(rows, key=lambda r: str(r["id"]))
    rng.shuffle(pool)
    return pool[:count]


def stratified_sample_val(rows, n, seed=42):
    """Deterministically sample up to n validation rows spread across levels and label/error_type."""
    if n <= 0 or not rows:
        return []
    rng = random.Random(seed)

    by_level = {}
    for r in rows:
        by_level.setdefault(row_level(r), []).append(r)

    levels = _level_order(by_level.keys())
    level_targets = _allocate_waterfill({lv: len(by_level[lv]) for lv in levels}, n, levels)

    selected = []
    global_et_counts = Counter()
    for lv in levels:
        lv_target = level_targets[lv]
        if lv_target <= 0:
            continue
        lv_rows = by_level[lv]
        ok_rows = [r for r in lv_rows if r.get("label") == "correct"]
        bad_rows = [r for r in lv_rows if r.get("label") != "correct"]

        k_ok = min(len(ok_rows), lv_target // 2)
        k_bad = min(len(bad_rows), lv_target - k_ok)
        if k_ok + k_bad < lv_target:
            k_ok = min(len(ok_rows), lv_target - k_bad)
            k_bad = min(len(bad_rows), lv_target - k_ok)

        selected.extend(_take_random(ok_rows, k_ok, rng))

        if k_bad > 0:
            by_et = {}
            for r in bad_rows:
                et = r.get("error_type") or "unknown"
                by_et.setdefault(et, []).append(r)
            et_order = _error_type_order(by_et.keys())
            tie_order = sorted(et_order, key=lambda et: (global_et_counts[et], et_order.index(et)))
            et_targets = _allocate_waterfill({et: len(by_et[et]) for et in et_order}, k_bad, tie_order)
            for et in et_order:
                picked = _take_random(by_et[et], et_targets[et], rng)
                selected.extend(picked)
                global_et_counts[et] += len(picked)

    return selected


def stratified_sample_junk(rows, n, seed=42):
    """Deterministically sample up to n junk rows spread across levels and junk_type."""
    if n <= 0 or not rows:
        return []
    rng = random.Random(seed)

    by_level = {}
    for r in rows:
        by_level.setdefault(row_level(r), []).append(r)

    levels = _level_order(by_level.keys())
    level_targets = _allocate_waterfill({lv: len(by_level[lv]) for lv in levels}, n, levels)

    selected = []
    global_jt_counts = Counter()
    for lv in levels:
        lv_target = level_targets[lv]
        if lv_target <= 0:
            continue
        by_jtype = {}
        for r in by_level[lv]:
            jt = str(r.get("junk_type") or "unknown")
            by_jtype.setdefault(jt, []).append(r)
        jt_order = sorted(by_jtype.keys())
        tie_order = sorted(jt_order, key=lambda jt: (global_jt_counts[jt], jt_order.index(jt)))
        jt_targets = _allocate_waterfill({jt: len(by_jtype[jt]) for jt in jt_order}, lv_target, tie_order)
        for jt in jt_order:
            picked = _take_random(by_jtype[jt], jt_targets[jt], rng)
            selected.extend(picked)
            global_jt_counts[jt] += len(picked)

    return selected


def build_sample_row(row, card, is_junk=False):
    target_forms = card.get("target_forms") or []
    if isinstance(target_forms, str):
        target_forms = [target_forms]
    return {
        "id": row["id"],
        "text": row["text"],
        "point_id": row["point_id"],
        "level": str(card.get("level") or row_level(row)).upper(),
        "title": card["title"],
        "meaning": card["meaning"],
        "target_forms": [str(x) for x in target_forms],
        "structure": short_structure(card.get("structure")),
        "label": "incorrect" if is_junk else row["label"],
        "error_type": "junk" if is_junk else row.get("error_type"),
    }


def score_ours(handoff, sample_rows, cards, batch_size=64):
    handoff = Path(handoff)
    run_meta = json.loads((handoff / "run.json").read_text(encoding="utf-8"))
    thresholds = json.loads((handoff / "thresholds.json").read_text(encoding="utf-8"))

    input_ids, attention_mask = _eval13.tokenize_junk(handoff, run_meta, sample_rows, cards)
    p_logits, err_logits = _eval13.predict_torch(
        handoff, run_meta, input_ids, attention_mask, batch_size=batch_size
    )

    temp = float(thresholds["temperature"])
    if temp <= 0:
        raise ValueError(f"temperature must be > 0, got {temp}")
    probs = _eval13.sigmoid(p_logits / temp)
    pred_errs = np.argmax(err_logits, axis=-1).astype(np.int8)
    levels = [r["level"] for r in sample_rows]
    raw_verdicts = _eval13.apply_thresholds(probs, levels, thresholds)

    out = []
    for row, raw_v, prob, pred_err in zip(sample_rows, raw_verdicts, probs, pred_errs):
        verdict = VERDICT_MAP[raw_v]
        out.append(
            {
                "id": row["id"],
                "verdict": verdict,
                "error_type": None if verdict == "correct" else TYPES[int(pred_err)],
                "p": round(float(prob), 6),
            }
        )
    return out


def write_jsonl(path, rows):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [json.dumps(r, ensure_ascii=False) for r in rows]
    path.write_text("\n".join(lines) + ("\n" if lines else ""), encoding="utf-8")


def main():
    p = argparse.ArgumentParser(description="Create Apple FoundationModels comparison sample and score our model.")
    p.add_argument("--handoff", required=True, help="Path to handoff directory (e.g. out/<run>/handoff)")
    p.add_argument("--val", default="data/val.jsonl", help="Validation JSONL path (default: data/val.jsonl)")
    p.add_argument("--junk", default="data/junk_eval.jsonl", help="Junk eval JSONL path (default: data/junk_eval.jsonl)")
    p.add_argument("--cards", default=None, help="Optional cards.jsonl path (default: data/cards.jsonl)")
    p.add_argument("--n", type=int, default=1000, help="Number of validation rows to sample (default: 1000)")
    p.add_argument("--junk-n", type=int, default=150, help="Number of junk rows to sample (default: 150)")
    p.add_argument("--seed", type=int, default=42, help="Random seed (default: 42)")
    p.add_argument("--out-dir", default="apple-eval", help="Output directory (default: ml/sentence-grader/apple-eval)")
    p.add_argument("--batch", type=int, default=64, help="PyTorch inference batch size (default: 64)")
    args = p.parse_args()

    handoff = _eval13.resolve_path(args.handoff)
    val_path = _eval13.resolve_path(args.val)
    junk_path = _eval13.resolve_path(args.junk)
    out_dir = Path(args.out_dir) if Path(args.out_dir).is_absolute() else ROOT / args.out_dir

    cards = _eval13.load_cards(args.cards)
    val_rows = read_jsonl(val_path)
    junk_rows = read_jsonl(junk_path) if args.junk_n > 0 else []

    val_sample = stratified_sample_val(val_rows, args.n, seed=args.seed)
    junk_sample = stratified_sample_junk(junk_rows, args.junk_n, seed=args.seed + 1)

    sample_rows = []
    seen_ids = set()
    for is_junk, group in ((False, val_sample), (True, junk_sample)):
        for row in group:
            rid = row["id"]
            if rid in seen_ids:
                raise SystemExit(f"Duplicate id across sampled rows: {rid}")
            seen_ids.add(rid)
            pid = row["point_id"]
            if pid not in cards:
                raise SystemExit(f"Card not found for point_id={pid} (row id={rid})")
            sample_rows.append(build_sample_row(row, cards[pid], is_junk=is_junk))

    ours_rows = score_ours(handoff, sample_rows, cards, batch_size=args.batch)

    sample_out = out_dir / "sample.jsonl"
    ours_out = out_dir / "ours.jsonl"
    write_jsonl(sample_out, sample_rows)
    write_jsonl(ours_out, ours_rows)

    lv_counts = Counter(r["level"] for r in sample_rows)
    et_counts = Counter("correct" if r["label"] == "correct" else (r["error_type"] or "unknown") for r in sample_rows)
    print(f"Wrote {len(sample_rows)} rows to {sample_out} ({len(val_sample)} val + {len(junk_sample)} junk)")
    print(f"Wrote {len(ours_rows)} predictions to {ours_out}")
    print("Levels:", ", ".join(f"{lv}={lv_counts[lv]}" for lv in _level_order(lv_counts.keys())))
    bucket_order = ["correct"] + [t for t in TYPES if t in et_counts] + (["junk"] if "junk" in et_counts else [])
    extras = sorted(k for k in et_counts if k not in bucket_order)
    print("Buckets:", ", ".join(f"{k}={et_counts[k]}" for k in bucket_order + extras))


if __name__ == "__main__":
    main()
