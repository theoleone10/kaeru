"""Evaluate a trained sentence grader run on the held-out learner eval set.

Usage:
  python scripts/17_eval_learner.py --run r4-130m [--out reports/learner-eval-r4-130m.md]
"""
import argparse, importlib.util, json, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.grader import LEVELS, MAX_LEN, TYPES, input_text, read_jsonl  # noqa: E402

EPS = 1e-9
LEARNER_GATE = 0.92
LENGTH_BUCKETS = ("<=10", "11-15", "16-20", ">=21")


def load_eval_module():
    path = Path(__file__).resolve().with_name("13_evaluate.py")
    spec = importlib.util.spec_from_file_location("eval_13", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load_json_first(paths, label):
    for p in paths:
        if p.exists():
            return json.loads(p.read_text(encoding="utf-8"))
    raise SystemExit(f"{label} not found (checked: {', '.join(str(p) for p in paths)})")


def length_bucket(text):
    n = len("".join(text.split()))
    if n <= 10:
        return "<=10"
    if n <= 15:
        return "11-15"
    if n <= 20:
        return "16-20"
    return ">=21"


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--run", required=True, help="run name under out/<run>")
    a.add_argument("--out", default=None, help="output markdown path (default reports/learner-eval-<run>.md)")
    a = a.parse_args()

    ev = load_eval_module()

    run_dir = ROOT / "out" / a.run
    handoff = run_dir / "handoff"
    run_meta = load_json_first([run_dir / "run.json", handoff / "run.json"], "run.json")
    thresholds = load_json_first([run_dir / "thresholds.json", handoff / "thresholds.json"], "thresholds.json")

    eval_dir = ROOT / "eval" / "learner"
    eval_files = sorted(eval_dir.glob("*.jsonl")) if eval_dir.exists() else []
    raw_rows = [row for path in eval_files for row in read_jsonl(path)]
    if not raw_rows:
        raise SystemExit(f"No learner eval rows found in {eval_dir}")

    cards = ev.load_cards()
    rows = []
    for row in raw_rows:
        pid = row.get("point_id")
        if pid not in cards:
            print(f"Warning: skipping row {row.get('id', '?')}: point_id {pid!r} not in cards", file=sys.stderr)
            continue
        rows.append(row)
    if not rows:
        raise SystemExit(f"No valid learner eval rows found in {eval_dir} (all rows skipped)")

    from transformers import AutoTokenizer

    tok = AutoTokenizer.from_pretrained(handoff)
    if not tok.sep_token:
        raise SystemExit("Tokenizer has no sep_token")

    texts = [input_text(cards[r["point_id"]], r["text"], tok.sep_token) for r in rows]
    enc = tok(texts, padding="max_length", truncation=True, max_length=MAX_LEN, return_tensors="np")
    ids, mask = enc["input_ids"], enc["attention_mask"]

    p_logits, _ = ev.predict_torch(handoff, run_meta, ids, mask)
    temp = float(thresholds["temperature"])
    if temp <= 0:
        raise SystemExit(f"temperature must be > 0, got {temp}")
    probs = ev.sigmoid(p_logits / temp)

    levels = [r["point_id"].split("-")[0].upper() for r in rows]
    verdicts = ev.apply_thresholds(probs, levels, thresholds)

    labels = []
    for r in rows:
        lbl = r.get("label")
        if lbl == "correct":
            labels.append(1)
        elif lbl == "incorrect":
            labels.append(0)
        else:
            raise SystemExit(f"Unexpected label {lbl!r} in row {r.get('id', '?')}")

    n = len(rows)
    dummy_err = np.full(n, -1, dtype=np.int8)
    dummy_pred = np.zeros(n, dtype=np.int8)

    def metrics(idxs):
        return ev.group_metrics(idxs, labels, dummy_err, verdicts, dummy_pred)

    all_idxs = list(range(n))
    overall = metrics(all_idxs)
    n_points = len({r["point_id"] for r in rows})

    level_groups = {}
    bucket_groups = {b: [] for b in LENGTH_BUCKETS}
    err_groups = {}
    for i, r in enumerate(rows):
        level_groups.setdefault(levels[i], []).append(i)
        bucket_groups[length_bucket(r["text"])].append(i)
        if labels[i] == 0:
            et = r.get("error_type") or "(none)"
            err_groups.setdefault(et, []).append(i)

    level_order = [lv for lv in LEVELS if lv in level_groups] + sorted(lv for lv in level_groups if lv not in LEVELS)
    err_order = [t for t in TYPES if t in err_groups] + sorted(
        t for t in err_groups if t not in TYPES and t != "(none)"
    )
    if "(none)" in err_groups:
        err_order.append("(none)")

    ok_rate = overall["correct_accepted"]
    gate_pass = ok_rate is not None and ok_rate + EPS >= LEARNER_GATE
    gate_line = f"Learner gate (correct accepted >= {LEARNER_GATE:.2f}): {'PASS' if gate_pass else 'FAIL'} ({ev.pct(ok_rate)})"

    false_rejects = sorted((i for i in all_idxs if labels[i] == 1 and verdicts[i] != "accept"), key=lambda i: probs[i])
    missed_wrong = sorted((i for i in all_idxs if labels[i] == 0 and verdicts[i] != "reject"), key=lambda i: -probs[i])

    g_th = thresholds["global"]
    lines = [
        f"# Learner evaluation `{a.run}`",
        "",
        f"- Run: `{run_meta.get('run', a.run)}` (`{run_meta.get('size', '?')}`, `{run_meta.get('model', '?')}`)",
        f"- Rows: {n} (correct {overall['n_ok']}, incorrect {overall['n_bad']}); points covered: {n_points}",
        f"- Temperature: `{temp:.4f}`; global thresholds: accept `{g_th['accept']:.4f}`, reject `{g_th['reject']:.4f}`",
        "",
        "## Overall",
        "",
        "| metric | value |",
        "|---|---|",
        f"| correct accepted | {ev.pct(overall['correct_accepted'])} |",
        f"| wrong caught | {ev.pct(overall['wrong_caught'])} |",
        f"| unsure | {ev.pct(overall['unsure'])} |",
        "",
        gate_line,
        "",
        "## By level",
        "",
        "| level | n | correct | wrong | correct accepted | wrong caught | unsure |",
        "|---|---|---|---|---|---|---|",
    ]
    for lv in level_order:
        m = metrics(level_groups[lv])
        lines.append(
            f"| {ev.md_cell(lv)} | {m['n']} | {m['n_ok']} | {m['n_bad']} | "
            f"{ev.pct(m['correct_accepted'])} | {ev.pct(m['wrong_caught'])} | {ev.pct(m['unsure'])} |"
        )

    lines += [
        "",
        "## By normalized length (chars without whitespace)",
        "",
        "| length | n | correct | wrong | correct accepted | wrong caught | unsure |",
        "|---|---|---|---|---|---|---|",
    ]
    for b in LENGTH_BUCKETS:
        m = metrics(bucket_groups[b])
        lines.append(
            f"| {ev.md_cell(b)} | {m['n']} | {m['n_ok']} | {m['n_bad']} | "
            f"{ev.pct(m['correct_accepted'])} | {ev.pct(m['wrong_caught'])} | {ev.pct(m['unsure'])} |"
        )

    lines += ["", "## Wrong caught by error_type", ""]
    if not err_order:
        lines.append("No wrong rows.")
    else:
        lines += ["| error_type | n | wrong caught |", "|---|---|---|"]
        for et in err_order:
            idxs = err_groups[et]
            caught = sum(verdicts[i] == "reject" for i in idxs)
            rate = caught / len(idxs) if idxs else None
            lines.append(f"| {ev.md_cell(et)} | {len(idxs)} | {ev.pct(rate)} |")

    lines += ["", "## False rejects (correct rows not accepted)", ""]
    if not false_rejects:
        lines.append("No false rejects.")
    else:
        lines += ["| p | point | verdict | text |", "|---|---|---|---|"]
        for i in false_rejects:
            r = rows[i]
            lines.append(
                f"| {probs[i]:.4f} | {ev.md_cell(r['point_id'])} | {ev.md_cell(verdicts[i])} | {ev.md_cell(r['text'])} |"
            )

    lines += ["", "## Missed wrong rows (incorrect rows not rejected)", ""]
    if not missed_wrong:
        lines.append("No missed wrong rows.")
    else:
        lines += ["| p | point | error_type | verdict | text |", "|---|---|---|---|---|"]
        for i in missed_wrong:
            r = rows[i]
            et = r.get("error_type") or "(none)"
            lines.append(
                f"| {probs[i]:.4f} | {ev.md_cell(r['point_id'])} | {ev.md_cell(et)} | "
                f"{ev.md_cell(verdicts[i])} | {ev.md_cell(r['text'])} |"
            )

    lines.append("")
    out_path = Path(a.out) if a.out else ROOT / "reports" / f"learner-eval-{a.run}.md"
    if not out_path.is_absolute():
        out_path = ROOT / out_path
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines), encoding="utf-8")

    print(f"Run: {a.run} | rows={n} (correct={overall['n_ok']}, wrong={overall['n_bad']}) | points={n_points}")
    print(
        f"correct accepted: {ev.pct(overall['correct_accepted'])} | "
        f"wrong caught: {ev.pct(overall['wrong_caught'])} | "
        f"unsure: {ev.pct(overall['unsure'])}"
    )
    print(gate_line)
    print(f"Report written to {out_path}")


if __name__ == "__main__":
    main()
