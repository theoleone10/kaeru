"""D2b (r5): drop Tatoeba positives that match a point's target_forms only inside another word -> data/positives.jsonl.

The app's target match is a regular expression, so らしい matches inside 素晴らしい, しか inside 悲しかった, わ inside
言わない. A positive is dropped when every target match starts in the middle of one UniDic token. Kaeru's own
examples are never dropped. A point is exempt when the check would drop one of its Kaeru examples (UniDic merges
that point's form into a longer word, as in 一日中 or 汗まみれ), or when config target_check.exempt_points names it
(compound verbs such as 飛び出す, 話しかける). Dropped rows go to data/target_drops.jsonl; counts per point go to
reports/target-check-<date>.md. Run after 02_positives and before 03_kana.
"""
import collections
import datetime
import sys
from pathlib import Path

import fugashi

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
from pipeline import CONFIG, ROOT, read_jsonl, write_jsonl  # noqa: E402


def load_target_spans():
    import importlib.util

    spec = importlib.util.spec_from_file_location("corrupt", ROOT / "scripts/04_corrupt.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.target_spans


def token_bounds(tagger, text):
    """(start, end) code-point offsets of each UniDic token, or None if a surface can't be found in `text`."""
    out, pos = [], 0
    for t in tagger(text):
        start = text.find(t.surface, pos)
        if start < 0:
            return None
        out.append((start, start + len(t.surface)))
        pos = start + len(t.surface)
    return out


def accidental(spans, bounds):
    """True when every target match starts strictly inside one token (so it is part of another word)."""
    return bool(spans) and all(any(s < a and z <= e for s, e in bounds) for a, z in spans)


def main():
    cfg = CONFIG.get("target_check", {})
    data = ROOT / CONFIG["paths"]["data"]
    pos = read_jsonl(data / "positives.jsonl")
    if not cfg.get("enabled", True):
        print("target_check disabled; positives unchanged", file=sys.stderr)
        return
    tagger = fugashi.Tagger()
    spans = load_target_spans()(pos)
    flagged = []
    for r, m in zip(pos, spans):
        b = token_bounds(tagger, m["text"])
        flagged.append(b is not None and accidental(m["spans"], b))
    kaeru_hits = collections.Counter(r["point_id"] for r, f in zip(pos, flagged) if f and r["source"] == "kaeru")
    exempt = set(cfg.get("exempt_points", [])) | set(kaeru_hits)
    keep, drops = [], []
    for r, f in zip(pos, flagged):
        (drops if f and r["source"] != "kaeru" and r["point_id"] not in exempt else keep).append(r)
    write_jsonl(data / "positives.jsonl", keep)
    write_jsonl(data / "target_drops.jsonl", drops)

    total = collections.Counter(r["point_id"] for r in pos)
    dropped = collections.Counter(r["point_id"] for r in drops)
    example = {}
    for r in drops:
        example.setdefault(r["point_id"], r["text"])
    date = datetime.date.today().isoformat()
    lines = [
        f"# Target check {date}",
        "",
        f"Positives {len(pos)}; dropped {len(drops)} whose every target match starts inside another word; kept {len(keep)}.",
        f"Exempt points: {', '.join(sorted(exempt)) or 'none'} (from config: {', '.join(sorted(cfg.get('exempt_points', []))) or 'none'}).",
        "",
        "| point | before | dropped | after | example dropped |",
        "|---|---|---|---|---|",
        *(f"| {k} | {total[k]} | {v} | {total[k] - v} | {example[k]} |" for k, v in dropped.most_common()),
        "",
    ]
    reports = ROOT / CONFIG["paths"]["reports"]
    reports.mkdir(parents=True, exist_ok=True)
    (reports / f"target-check-{date}.md").write_text("\n".join(lines), encoding="utf-8")
    under = sorted(k for k in total if total[k] - dropped[k] < CONFIG["positives"]["fill_below"] <= total[k])
    print(f"target check: dropped {len(drops)} of {len(pos)} positives; {len(under)} points fell under fill_below: {' '.join(under)}", file=sys.stderr)


if __name__ == "__main__":
    main()
