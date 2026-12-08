#!/usr/bin/env python3
"""Compare Apple on-device FoundationModels predictions against our grader (stdlib only).

Reads sample.jsonl, ours.jsonl, and apple.jsonl and writes report.md.

Usage (on macOS with stock python3):
  python3 report.py
  python3 report.py --sample sample.jsonl --ours ours.jsonl --apple apple.jsonl --out report.md
"""
import argparse
import json
from pathlib import Path

LEVELS = ["N5", "N4", "N3", "N2", "N1"]
TYPES = ["connection", "meaning", "register", "particle", "lookalike", "ungrammatical", "unnatural"]
VALID_APPLE_VERDICTS = ("correct", "incorrect")
VALID_OURS_VERDICTS = ("correct", "incorrect", "unsure")


def read_jsonl(path):
    # split("\n"), not splitlines(): JSON strings may hold U+2028
    text = Path(path).read_text(encoding="utf-8")
    return [json.loads(line) for line in text.split("\n") if line.strip()]


def pct(value):
    return f"{value * 100:.2f}%" if value is not None else "n/a"


def fmt_ms(value):
    return f"{value:.1f} ms" if value is not None else "n/a"


def md_cell(text):
    if text is None:
        return ""
    return str(text).replace("|", "\\|").replace("\r", " ").replace("\n", " ")


def percentile(values, q):
    """Linear-interpolated percentile (q in [0, 1]) using stdlib only."""
    if not values:
        return None
    xs = sorted(float(v) for v in values)
    if len(xs) == 1:
        return xs[0]
    idx = (len(xs) - 1) * q
    lo = int(idx)
    hi = min(lo + 1, len(xs) - 1)
    frac = idx - lo
    return xs[lo] * (1.0 - frac) + xs[hi] * frac


def _level_order(keys):
    return [lv for lv in LEVELS if lv in keys] + sorted(lv for lv in keys if lv not in LEVELS)


def _error_type_order(keys):
    return [t for t in TYPES if t in keys] + sorted(t for t in keys if t not in TYPES)


def _is_apple_answered(apple_row):
    return apple_row.get("status") == "ok" and apple_row.get("verdict") in VALID_APPLE_VERDICTS


def _apple_status(apple_row):
    if _is_apple_answered(apple_row):
        return "ok"
    st = apple_row.get("status")
    return st if st in ("refused", "error") else "error"


def compute_metrics(records, pred_key):
    """Compute core metrics on a list of joined records for pred_key ('ours', 'apple', 'apple_fallback')."""
    non_junk = [r for r in records if not r["is_junk"]]
    ok_rows = [r for r in non_junk if r["sample"]["label"] == "correct"]
    bad_rows = [r for r in non_junk if r["sample"]["label"] != "correct"]
    junk_rows = [r for r in records if r["is_junk"]]

    ok_accepted = sum(r[pred_key]["verdict"] == "correct" for r in ok_rows)
    bad_caught = sum(r[pred_key]["verdict"] == "incorrect" for r in bad_rows)
    caught_typed = [
        r for r in bad_rows
        if r[pred_key]["verdict"] == "incorrect" and r["sample"].get("error_type")
    ]
    right_type = sum(
        r[pred_key].get("error_type") == r["sample"].get("error_type")
        for r in caught_typed
    )
    junk_rejected = sum(r[pred_key]["verdict"] != "correct" for r in junk_rows)
    unsure = sum(r[pred_key]["verdict"] == "unsure" for r in non_junk)

    return {
        "n_total": len(records),
        "n_val": len(non_junk),
        "n_ok": len(ok_rows),
        "n_bad": len(bad_rows),
        "n_junk": len(junk_rows),
        "n_caught_typed": len(caught_typed),
        "correct_accepted": ok_accepted / len(ok_rows) if ok_rows else None,
        "wrong_caught": bad_caught / len(bad_rows) if bad_rows else None,
        "error_type_acc": right_type / len(caught_typed) if caught_typed else None,
        "junk_rejected": junk_rejected / len(junk_rows) if junk_rows else None,
        "unsure_count": unsure,
        "unsure_rate": unsure / len(non_junk) if non_junk else None,
    }


def _format_gold(sample):
    if sample.get("error_type") == "junk":
        return "junk"
    if sample.get("label") == "correct":
        return "correct"
    et = sample.get("error_type")
    return f"incorrect ({et})" if et else "incorrect"


def _format_pred(pred, include_p=False):
    v = pred.get("verdict") or "none"
    et = pred.get("error_type")
    parts = []
    if v != "correct" and et:
        parts.append(str(et))
    if include_p and pred.get("p") is not None:
        parts.append(f"p={float(pred['p']):.3f}")
    return f"{v} ({', '.join(parts)})" if parts else v


def _verdict_matches_gold(sample, pred):
    if sample.get("error_type") == "junk":
        return pred.get("verdict") != "correct"
    if sample.get("label") == "correct":
        return pred.get("verdict") == "correct"
    return pred.get("verdict") == "incorrect"


def evaluate_comparison(sample_rows, ours_rows, apple_rows, max_disagreements=30):
    """Compute all comparison metrics and disagreements from in-memory row lists."""
    ours_by_id = {r["id"]: r for r in ours_rows}
    apple_by_id = {r["id"]: r for r in apple_rows}

    joined = []
    for s in sample_rows:
        rid = s["id"]
        o = ours_by_id.get(rid)
        a = apple_by_id.get(rid)
        if o is None or a is None:
            continue
        if o.get("verdict") not in VALID_OURS_VERDICTS:
            continue
        answered = _is_apple_answered(a)
        status = _apple_status(a)
        fallback = (
            {"verdict": a["verdict"], "error_type": a.get("error_type")}
            if answered
            else {"verdict": o["verdict"], "error_type": o.get("error_type")}
        )
        joined.append(
            {
                "id": rid,
                "level": str(s.get("level") or "").upper(),
                "is_junk": s.get("error_type") == "junk",
                "sample": s,
                "ours": o,
                "apple": a,
                "apple_answered": answered,
                "apple_status": status,
                "apple_fallback": fallback,
            }
        )

    both_answered = [r for r in joined if r["apple_answered"]]
    n_joined = len(joined)
    n_answered = len(both_answered)
    n_refused = sum(r["apple_status"] == "refused" for r in joined)
    n_error = sum(r["apple_status"] == "error" for r in joined)
    n_no_answer = n_refused + n_error

    ok_ms = [float(r["apple"]["ms"]) for r in both_answered if r["apple"].get("ms") is not None]
    all_ms = [float(r["apple"]["ms"]) for r in joined if r["apple"].get("ms") is not None]

    overall = {
        "ours_answered": compute_metrics(both_answered, "ours"),
        "apple_answered": compute_metrics(both_answered, "apple"),
        "ours_all": compute_metrics(joined, "ours"),
        "apple_fallback": compute_metrics(joined, "apple_fallback"),
    }

    # Per-level metrics
    level_keys = _level_order({r["level"] for r in joined})
    by_level = {}
    for lv in level_keys:
        lv_all = [r for r in joined if r["level"] == lv]
        lv_ans = [r for r in both_answered if r["level"] == lv]
        by_level[lv] = {
            "n_all": len(lv_all),
            "n_answered": len(lv_ans),
            "n_refused": sum(r["apple_status"] == "refused" for r in lv_all),
            "n_error": sum(r["apple_status"] == "error" for r in lv_all),
            "n_no_answer": sum(not r["apple_answered"] for r in lv_all),
            "ours_answered": compute_metrics(lv_ans, "ours"),
            "apple_answered": compute_metrics(lv_ans, "apple"),
            "ours_all": compute_metrics(lv_all, "ours"),
            "apple_fallback": compute_metrics(lv_all, "apple_fallback"),
        }

    # Per-error-type metrics (non-junk wrong rows) + junk
    et_keys = _error_type_order(
        {
            r["sample"]["error_type"]
            for r in joined
            if not r["is_junk"] and r["sample"].get("label") != "correct" and r["sample"].get("error_type")
        }
    )
    by_error_type = {}
    for et in et_keys:
        et_all = [
            r for r in joined
            if not r["is_junk"] and r["sample"].get("label") != "correct" and r["sample"].get("error_type") == et
        ]
        et_ans = [r for r in et_all if r["apple_answered"]]
        by_error_type[et] = {
            "n_all": len(et_all),
            "n_answered": len(et_ans),
            "n_no_answer": sum(not r["apple_answered"] for r in et_all),
            "ours_answered": compute_metrics(et_ans, "ours"),
            "apple_answered": compute_metrics(et_ans, "apple"),
            "ours_all": compute_metrics(et_all, "ours"),
            "apple_fallback": compute_metrics(et_all, "apple_fallback"),
        }

    junk_all = [r for r in joined if r["is_junk"]]
    junk_ans = [r for r in junk_all if r["apple_answered"]]
    junk_summary = {
        "n_all": len(junk_all),
        "n_answered": len(junk_ans),
        "n_no_answer": sum(not r["apple_answered"] for r in junk_all),
        "ours_answered": compute_metrics(junk_ans, "ours"),
        "apple_answered": compute_metrics(junk_ans, "apple"),
        "ours_all": compute_metrics(junk_all, "ours"),
        "apple_fallback": compute_metrics(junk_all, "apple_fallback"),
    }

    # Disagreements on rows both answered (verdict differs first; then caught-wrong error-type differs)
    level_rank = {lv: i for i, lv in enumerate(LEVELS)}
    verdict_disagreements = []
    type_disagreements = []
    for r in both_answered:
        o_v = r["ours"]["verdict"]
        a_v = r["apple"]["verdict"]
        if o_v != a_v:
            ours_ok = _verdict_matches_gold(r["sample"], r["ours"])
            apple_ok = _verdict_matches_gold(r["sample"], r["apple"])
            # Prioritize rows where one model was right and the other wrong
            priority = 0 if (ours_ok != apple_ok) else 1
            verdict_disagreements.append((priority, level_rank.get(r["level"], 99), r["id"], "verdict", r))
        elif (
            not r["is_junk"]
            and r["sample"].get("label") != "correct"
            and o_v == "incorrect"
            and a_v == "incorrect"
            and r["ours"].get("error_type") != r["apple"].get("error_type")
        ):
            type_disagreements.append((2, level_rank.get(r["level"], 99), r["id"], "error_type", r))

    verdict_disagreements.sort(key=lambda t: (t[0], t[1], t[2]))
    type_disagreements.sort(key=lambda t: (t[0], t[1], t[2]))
    all_disagreements = verdict_disagreements + type_disagreements

    disagreements = [
        {
            "id": r["id"],
            "level": r["level"],
            "point_id": r["sample"].get("point_id", ""),
            "text": r["sample"].get("text", ""),
            "gold": _format_gold(r["sample"]),
            "ours": _format_pred(r["ours"], include_p=True),
            "apple": _format_pred(r["apple"], include_p=False),
            "explanation": r["apple"].get("explanation") or "",
            "kind": kind,
        }
        for _, _, _, kind, r in all_disagreements[:max_disagreements]
    ]

    return {
        "counts": {
            "sample": len(sample_rows),
            "ours": len(ours_rows),
            "apple": len(apple_rows),
            "joined": n_joined,
            "answered": n_answered,
            "refused": n_refused,
            "error": n_error,
            "no_answer": n_no_answer,
            "refusal_rate": n_refused / n_joined if n_joined else None,
            "error_rate": n_error / n_joined if n_joined else None,
            "no_answer_rate": n_no_answer / n_joined if n_joined else None,
        },
        "latency": {
            "ok_median_ms": percentile(ok_ms, 0.50),
            "ok_p90_ms": percentile(ok_ms, 0.90),
            "all_median_ms": percentile(all_ms, 0.50),
            "all_p90_ms": percentile(all_ms, 0.90),
        },
        "overall": overall,
        "level_order": level_keys,
        "by_level": by_level,
        "error_type_order": et_keys,
        "by_error_type": by_error_type,
        "junk": junk_summary,
        "total_verdict_disagreements": len(verdict_disagreements),
        "total_type_disagreements": len(type_disagreements),
        "disagreements": disagreements,
    }


def render_report(res):
    c = res["counts"]
    lat = res["latency"]
    ov = res["overall"]
    oa = ov["ours_answered"]
    aa = ov["apple_answered"]
    o_all = ov["ours_all"]
    afb = ov["apple_fallback"]

    lines = [
        "# Apple FoundationModels vs. Kaeru Grader",
        "",
        "## Coverage, Refusals & Latency",
        "",
        f"- Sample rows: {c['sample']} (ours: {c['ours']}, apple: {c['apple']}, matched: {c['joined']})",
        f"- Apple answered (`ok`): **{c['answered']}** / {c['joined']} ({pct(c['answered'] / c['joined'] if c['joined'] else None)})",
        f"- Apple no-answer: **{c['no_answer']}** ({pct(c['no_answer_rate'])}) — refused: {c['refused']} ({pct(c['refusal_rate'])}), error: {c['error']} ({pct(c['error_rate'])})",
        f"- Apple latency (answered): median **{fmt_ms(lat['ok_median_ms'])}**, p90 **{fmt_ms(lat['ok_p90_ms'])}**"
        + (
            f" (all rows: median {fmt_ms(lat['all_median_ms'])}, p90 {fmt_ms(lat['all_p90_ms'])})"
            if c["no_answer"] > 0
            else ""
        ),
        "",
        "## Overall Comparison",
        "",
        "Rows both answered (`status == ok` for Apple) are compared head-to-head. "
        "The fallback column evaluates all matched rows with Apple's refused/error rows falling back to our model.",
        "",
        "| metric | Ours (both answered) | Apple (both answered) | Ours (all matched) | Apple + fallback to ours (all) |",
        "|---|---|---|---|---|",
        f"| validation rows (ok / wrong) | {oa['n_val']} ({oa['n_ok']} / {oa['n_bad']}) | {aa['n_val']} ({aa['n_ok']} / {aa['n_bad']}) | {o_all['n_val']} ({o_all['n_ok']} / {o_all['n_bad']}) | {afb['n_val']} ({afb['n_ok']} / {afb['n_bad']}) |",
        f"| correct accepted | {pct(oa['correct_accepted'])} | {pct(aa['correct_accepted'])} | {pct(o_all['correct_accepted'])} | {pct(afb['correct_accepted'])} |",
        f"| wrong caught | {pct(oa['wrong_caught'])} | {pct(aa['wrong_caught'])} | {pct(o_all['wrong_caught'])} | {pct(afb['wrong_caught'])} |",
        f"| error-type acc (on caught wrong) | {pct(oa['error_type_acc'])} | {pct(aa['error_type_acc'])} | {pct(o_all['error_type_acc'])} | {pct(afb['error_type_acc'])} |",
        f"| junk rejected (n={oa['n_junk']} / {o_all['n_junk']}) | {pct(oa['junk_rejected'])} | {pct(aa['junk_rejected'])} | {pct(o_all['junk_rejected'])} | {pct(afb['junk_rejected'])} |",
    ]
    if o_all["unsure_count"] > 0:
        lines.append(
            f"| unsure (ours only) | {pct(oa['unsure_rate'])} ({oa['unsure_count']}) | n/a | {pct(o_all['unsure_rate'])} ({o_all['unsure_count']}) | {pct(afb['unsure_rate'])} ({afb['unsure_count']}) |"
        )

    lines += [
        "",
        "## Per-Level (Both Answered)",
        "",
        "| level | n (ok/bad/junk) | no-ans | Ours ok acc | Apple ok acc | Ours wrong caught | Apple wrong caught | Ours err-type | Apple err-type | Ours junk rej | Apple junk rej |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for lv in res["level_order"]:
        g = res["by_level"][lv]
        mo = g["ours_answered"]
        ma = g["apple_answered"]
        lines.append(
            f"| {lv} | {mo['n_total']} ({mo['n_ok']}/{mo['n_bad']}/{mo['n_junk']}) | {g['n_no_answer']} | "
            f"{pct(mo['correct_accepted'])} | {pct(ma['correct_accepted'])} | "
            f"{pct(mo['wrong_caught'])} | {pct(ma['wrong_caught'])} | "
            f"{pct(mo['error_type_acc'])} | {pct(ma['error_type_acc'])} | "
            f"{pct(mo['junk_rejected'])} | {pct(ma['junk_rejected'])} |"
        )

    lines += [
        "",
        "## Per-Level (Apple + Fallback to Ours, All Matched)",
        "",
        "| level | n (ok/bad/junk) | fallback rows | Ours ok acc | Apple+FB ok acc | Ours wrong caught | Apple+FB wrong caught | Ours err-type | Apple+FB err-type | Ours junk rej | Apple+FB junk rej |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for lv in res["level_order"]:
        g = res["by_level"][lv]
        mo = g["ours_all"]
        mf = g["apple_fallback"]
        lines.append(
            f"| {lv} | {mo['n_total']} ({mo['n_ok']}/{mo['n_bad']}/{mo['n_junk']}) | {g['n_no_answer']} | "
            f"{pct(mo['correct_accepted'])} | {pct(mf['correct_accepted'])} | "
            f"{pct(mo['wrong_caught'])} | {pct(mf['wrong_caught'])} | "
            f"{pct(mo['error_type_acc'])} | {pct(mf['error_type_acc'])} | "
            f"{pct(mo['junk_rejected'])} | {pct(mf['junk_rejected'])} |"
        )

    lines += [
        "",
        "## Per Error Type",
        "",
        "| error_type | answered | no-ans | Ours caught/rej | Apple caught/rej | Apple+FB caught/rej | Ours err-type | Apple err-type | Apple+FB err-type |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for et in res["error_type_order"]:
        g = res["by_error_type"][et]
        mo = g["ours_answered"]
        ma = g["apple_answered"]
        mf = g["apple_fallback"]
        lines.append(
            f"| {md_cell(et)} | {g['n_answered']} | {g['n_no_answer']} | "
            f"{pct(mo['wrong_caught'])} | {pct(ma['wrong_caught'])} | {pct(mf['wrong_caught'])} | "
            f"{pct(mo['error_type_acc'])} | {pct(ma['error_type_acc'])} | {pct(mf['error_type_acc'])} |"
        )
    jg = res["junk"]
    lines.append(
        f"| junk | {jg['n_answered']} | {jg['n_no_answer']} | "
        f"{pct(jg['ours_answered']['junk_rejected'])} | {pct(jg['apple_answered']['junk_rejected'])} | "
        f"{pct(jg['apple_fallback']['junk_rejected'])} | n/a | n/a | n/a |"
    )

    lines += [
        "",
        f"## Disagreements (showing {len(res['disagreements'])} of {res['total_verdict_disagreements']} verdict + {res['total_type_disagreements']} error-type disagreements)",
        "",
    ]
    if not res["disagreements"]:
        lines.append("No disagreements on rows both models answered.")
    else:
        lines += [
            "| # | level | point_id | text | gold | ours | apple | apple explanation |",
            "|---|---|---|---|---|---|---|---|",
        ]
        for idx, d in enumerate(res["disagreements"], 1):
            lines.append(
                f"| {idx} | {md_cell(d['level'])} | {md_cell(d['point_id'])} | {md_cell(d['text'])} | "
                f"{md_cell(d['gold'])} | {md_cell(d['ours'])} | {md_cell(d['apple'])} | {md_cell(d['explanation'])} |"
            )

    lines.append("")
    return "\n".join(lines)


def generate_report(sample_path, ours_path, apple_path, out_path, max_disagreements=30):
    sample_rows = read_jsonl(sample_path)
    ours_rows = read_jsonl(ours_path)
    apple_rows = read_jsonl(apple_path)
    res = evaluate_comparison(sample_rows, ours_rows, apple_rows, max_disagreements=max_disagreements)
    md = render_report(res)
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(md, encoding="utf-8")
    return res, out_path


def main():
    base = Path(__file__).resolve().parent
    p = argparse.ArgumentParser(description="Compare Apple FoundationModels vs. Kaeru grader.")
    p.add_argument("--sample", default=str(base / "sample.jsonl"), help="Path to sample.jsonl")
    p.add_argument("--ours", default=str(base / "ours.jsonl"), help="Path to ours.jsonl")
    p.add_argument("--apple", default=str(base / "apple.jsonl"), help="Path to apple.jsonl")
    p.add_argument("--out", default=str(base / "report.md"), help="Output Markdown report path")
    p.add_argument("--max-disagreements", type=int, default=30, help="Max disagreements to show (default: 30)")
    args = p.parse_args()

    res, out_path = generate_report(
        args.sample, args.ours, args.apple, args.out, max_disagreements=args.max_disagreements
    )
    c = res["counts"]
    oa = res["overall"]["ours_answered"]
    aa = res["overall"]["apple_answered"]
    print(
        f"Matched {c['joined']} rows (Apple ok={c['answered']}, refused={c['refused']}, error={c['error']})."
    )
    print(
        f"Both answered — Ours: ok={pct(oa['correct_accepted'])}, bad={pct(oa['wrong_caught'])}, "
        f"err={pct(oa['error_type_acc'])}, junk={pct(oa['junk_rejected'])}"
    )
    print(
        f"Both answered — Apple: ok={pct(aa['correct_accepted'])}, bad={pct(aa['wrong_caught'])}, "
        f"err={pct(aa['error_type_acc'])}, junk={pct(aa['junk_rejected'])}"
    )
    print(f"Report written to {out_path}")


if __name__ == "__main__":
    main()
