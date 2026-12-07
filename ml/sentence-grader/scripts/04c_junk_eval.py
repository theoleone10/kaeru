"""D4c: held-out junk evaluation set -> data/junk_eval.jsonl (NEVER trained on).

Usage: python scripts/04c_junk_eval.py [--input FILE] [--output FILE] [--val FILE] [--cards FILE] [--size N]
"""
import argparse
import sys
from collections import Counter, defaultdict
from pathlib import Path

import fugashi

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
from junk import (  # noqa: E402
    EVAL_TYPES,
    build_donor_pool,
    hash_key,
    load_title_kana,
    make_junk_text,
    make_row,
    pick_span,
    split_groups,
    target_spans,
    tokenize,
)
from pipeline import CONFIG, ROOT, SEED, read_jsonl, rng, write_jsonl  # noqa: E402

DEFAULT_SIZE = int(CONFIG["junk"]["eval_size"])
DEFAULT_EVAL_SEED = int(CONFIG["junk"]["eval_seed"])
DEFAULT_VAL_FRACTION = float(CONFIG["split"]["val_fraction"])


def select_val_positives(
    positives: list[dict],
    val_rows: list[dict] | None = None,
    val_fraction: float = DEFAULT_VAL_FRACTION,
    split_seed: int = SEED,
) -> list[dict]:
    """Return only positives whose split is validation.

    When val_rows (from data/val.jsonl) is provided, matches positives whose id is a source_id in val_rows.
    Otherwise applies the exact splitGroups logic from src/lib.ts.
    """
    if val_rows is not None:
        val_source_ids = {r.get("source_id") or r["id"] for r in val_rows}
        return [p for p in positives if p["id"] in val_source_ids]
    val_idxs = split_groups(positives, val_fraction, seed=split_seed)
    return [p for i, p in enumerate(positives) if i in val_idxs]


def fair_order(rows: list[dict], seed: int) -> list[dict]:
    """Spread rows evenly across points (matches src/lib.ts fairSample ordering)."""
    ranked = []
    seen: Counter[str] = Counter()
    for r in sorted(rows, key=lambda x: hash_key(f"junk-eval:{x['id']}", seed)):
        pid = r["point_id"]
        rank = seen[pid]
        seen[pid] += 1
        ranked.append((rank, hash_key(f"junk-eval:{r['id']}", seed), r))
    ranked.sort(key=lambda item: (item[0], item[1]))
    return [item[2] for item in ranked]


def generate_eval_junk(
    positives: list[dict],
    tagger,
    val_rows: list[dict] | None = None,
    title_kana: list[tuple[str, str]] | None = None,
    size: int = DEFAULT_SIZE,
    seed: int = DEFAULT_EVAL_SEED,
    val_fraction: float = DEFAULT_VAL_FRACTION,
    split_seed: int = SEED,
) -> list[dict]:
    """Generate held-out junk evaluation rows strictly from validation positives."""
    if seed == split_seed:
        raise ValueError(f"eval seed ({seed}) must differ from training seed ({split_seed})")

    positive_texts: dict[str, set[str]] = defaultdict(set)
    for p in positives:
        positive_texts[p["point_id"]].add(p["text"])

    val_positives = select_val_positives(positives, val_rows=val_rows, val_fraction=val_fraction, split_seed=split_seed)
    if not val_positives:
        return []

    ordered = fair_order(val_positives, seed)
    # Only call target_spans on enough candidates to comfortably fill `size`
    candidates = ordered[:max(size * 2, size + 200)]
    matches = target_spans(candidates)
    for p, m in zip(candidates, matches):
        positive_texts[p["point_id"]].add(m["text"])

    donor_source = val_positives if len(val_positives) >= 20 else positives
    donor_pool = build_donor_pool(donor_source, tagger, seed=seed)
    if title_kana is None:
        title_kana = load_title_kana()

    rows: list[dict] = []
    type_counts: Counter[str] = Counter()
    seen: set[tuple[str, str]] = set()
    for p, m in zip(candidates, matches):
        if len(rows) >= size:
            break
        text = m["text"]
        r_pick = rng(f"junk-eval-pick:{p['id']}", seed)
        span = pick_span(text, m["spans"], r_pick)
        if span is None:
            continue
        tokens = tokenize(tagger, text)
        type_order = sorted(
            EVAL_TYPES,
            key=lambda t: (type_counts[t], rng(f"junk-eval-type:{p['id']}:{t}", seed).random()),
        )
        for jtype in type_order:
            r_gen = rng(f"junk-eval-gen:{p['id']}:{jtype}", seed)
            cand = make_junk_text(jtype, text, tokens, span, p["id"], p["point_id"], donor_pool, title_kana, r_gen)
            if cand and cand not in positive_texts[p["point_id"]] and (p["point_id"], cand) not in seen:
                rows.append(make_row(p, cand, jtype, seed))
                type_counts[jtype] += 1
                seen.add((p["point_id"], cand))
                break
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default=ROOT / "data/positives.jsonl")
    ap.add_argument("--output", default=ROOT / "data/junk_eval.jsonl")
    ap.add_argument("--val", default=None, help="optional data/val.jsonl to source val parent ids from")
    ap.add_argument("--use-split-groups", action="store_true", help="always derive val parents via splitGroups instead of reading data/val.jsonl")
    ap.add_argument("--cards", default=None, help="optional data/cards.jsonl for lesson_kana titles")
    ap.add_argument("--size", type=int, default=DEFAULT_SIZE)
    ap.add_argument("--seed", type=int, default=DEFAULT_EVAL_SEED)
    a = ap.parse_args()

    positives = read_jsonl(a.input)
    if len({p["id"] for p in positives}) != len(positives):
        raise SystemExit("positives have duplicate ids")

    val_rows = None
    default_val = ROOT / "data/val.jsonl"
    if a.val:
        val_rows = read_jsonl(a.val)
        val_src = str(a.val)
    elif not a.use_split_groups and Path(a.input).resolve() == (ROOT / "data/positives.jsonl").resolve() and default_val.exists():
        val_rows = read_jsonl(default_val)
        val_src = str(default_val)
    else:
        val_src = f"splitGroups(val_fraction={DEFAULT_VAL_FRACTION})"

    title_kana = load_title_kana(a.cards)
    rows = generate_eval_junk(
        positives,
        fugashi.Tagger(),
        val_rows=val_rows,
        title_kana=title_kana,
        size=a.size,
        seed=a.seed,
    )
    write_jsonl(a.output, rows)
    by_type = dict(sorted(Counter(r["junk_type"] for r in rows).items()))
    by_level = dict(sorted(Counter(r["level"] for r in rows).items()))
    n_points = len({r["point_id"] for r in rows})
    print(
        f"wrote {len(rows)} junk eval rows across {n_points} points (val source: {val_src}); "
        f"by type {by_type}; by level {by_level}",
        file=sys.stderr,
    )


if __name__ == "__main__":
    main()
