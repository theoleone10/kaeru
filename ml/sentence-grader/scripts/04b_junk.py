"""D4b: synthetic junk negatives from positives -> data/junk.jsonl.

Usage: python scripts/04b_junk.py [--input FILE] [--output FILE] [--rate FLOAT]
"""
import argparse
import sys
from collections import Counter, defaultdict
from pathlib import Path

import fugashi

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
from junk import (  # noqa: E402
    TRAIN_TYPES,
    build_donor_pool,
    make_junk_text,
    make_row,
    pick_span,
    target_spans,
    tokenize,
)
from pipeline import CONFIG, ROOT, SEED, read_jsonl, rng, write_jsonl  # noqa: E402

DEFAULT_RATE = float(CONFIG["junk"]["sample_rate"])


def generate_junk(positives: list[dict], tagger, rate: float = DEFAULT_RATE, seed: int = SEED) -> list[dict]:
    """Generate at most one junk row per sampled positive using only the 5 training junk types."""
    positive_texts: dict[str, set[str]] = defaultdict(set)
    for p in positives:
        positive_texts[p["point_id"]].add(p["text"])

    sampled = sorted(
        (p for p in positives if rng(f"junk-sample:{p['id']}", seed).random() < rate),
        key=lambda p: p["id"],
    )
    if not sampled:
        return []

    matches = target_spans(sampled)
    for p, m in zip(sampled, matches):
        positive_texts[p["point_id"]].add(m["text"])

    donor_pool = build_donor_pool(positives, tagger, seed=seed)
    rows: list[dict] = []
    for p, m in zip(sampled, matches):
        text = m["text"]
        r_pick = rng(f"junk-pick:{p['id']}", seed)
        span = pick_span(text, m["spans"], r_pick)
        if span is None:
            continue
        tokens = tokenize(tagger, text)
        order = list(TRAIN_TYPES)
        r_pick.shuffle(order)
        for jtype in order:
            r_gen = rng(f"junk-gen:{p['id']}:{jtype}", seed)
            cand = make_junk_text(jtype, text, tokens, span, p["id"], p["point_id"], donor_pool, [], r_gen)
            if cand and cand not in positive_texts[p["point_id"]]:
                rows.append(make_row(p, cand, jtype, seed))
                break
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default=ROOT / "data/positives.jsonl")
    ap.add_argument("--output", default=ROOT / "data/junk.jsonl")
    ap.add_argument("--rate", type=float, default=DEFAULT_RATE)
    a = ap.parse_args()

    positives = read_jsonl(a.input)
    if len({p["id"] for p in positives}) != len(positives):
        raise SystemExit("positives have duplicate ids")

    rows = generate_junk(positives, fugashi.Tagger(), rate=a.rate, seed=SEED)
    write_jsonl(a.output, rows)
    by_type = dict(sorted(Counter(r["junk_type"] for r in rows).items()))
    by_level = dict(sorted(Counter(r["level"] for r in rows).items()))
    print(f"wrote {len(rows)} junk rows from {len(positives)} positives (rate={a.rate}); by type {by_type}; by level {by_level}", file=sys.stderr)


if __name__ == "__main__":
    main()
