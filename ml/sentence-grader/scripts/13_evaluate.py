"""Evaluate the Core ML (or PyTorch) sentence grader on validation and check the release gate (spec 7.12).

Usage:
  python scripts/13_evaluate.py --handoff out/<run>/handoff --version <v> [--val data/val.jsonl] [--junk data/junk_eval.jsonl]
  python scripts/13_evaluate.py --handoff out/<run>/handoff --version <v> --torch [--val data/val.jsonl] [--junk data/junk_eval.jsonl]
"""
import argparse, json, sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.grader import Grader, LEVELS, MAX_LEN, TYPES, input_text, read_jsonl  # noqa: E402

EPS = 1e-9
JUNK_GATE = 0.95
LEVEL_GAP = {"N1": 0.06}  # N1 may sit 6pp below overall (owner decision 2026-12-06, DECISIONS.md)
GATE_PASS_LINE = "Release gate: PASS"
GATE_FAIL_LINE = "Release gate: FAIL"


def resolve_path(path_str):
    p = Path(path_str)
    return p if p.is_absolute() or p.exists() else ROOT / p


def sigmoid(x):
    x = np.clip(np.asarray(x, dtype=np.float64), -60.0, 60.0)
    return 1.0 / (1.0 + np.exp(-x))


def pct(v):
    return f"{v * 100:.2f}%" if v is not None else "n/a"


def md_cell(text):
    return str(text).replace("|", "\\|").replace("\r", " ").replace("\n", " ")


def predict_coreml(mlpackage_path, input_ids, attention_mask):
    import coremltools as ct

    if not mlpackage_path.exists():
        raise SystemExit(f"Core ML model not found: {mlpackage_path}")
    model = ct.models.MLModel(str(mlpackage_path))
    n = len(input_ids)
    p_logits = np.empty(n, dtype=np.float32)
    err_logits = np.empty((n, len(TYPES)), dtype=np.float32)
    ids32 = np.ascontiguousarray(input_ids, dtype=np.int32)
    mask32 = np.ascontiguousarray(attention_mask, dtype=np.int32)
    for i in range(n):
        out = model.predict({"input_ids": ids32[i:i + 1], "attention_mask": mask32[i:i + 1]})
        p_logits[i] = float(np.asarray(out["p_logit"]).reshape(-1)[0])
        err_logits[i] = np.asarray(out["err_logits"], dtype=np.float32).reshape(len(TYPES))
    return p_logits, err_logits


def predict_torch(handoff, run_meta, input_ids, attention_mask, batch_size=64):
    import torch
    from safetensors.torch import load_file
    from transformers import AutoConfig, AutoModel

    weights = handoff / "model.safetensors"
    if not weights.exists():
        raise SystemExit(f"PyTorch weights not found: {weights}")
    if (handoff / "config.json").exists():
        cfg = AutoConfig.from_pretrained(handoff)
        model = Grader(enc=AutoModel.from_config(cfg, attn_implementation="sdpa"))
    else:
        model = Grader(
            size=run_meta.get("size", "70m"),
            model=run_meta.get("model"),
            revision=run_meta.get("revision"),
        )
    model.load_state_dict(load_file(str(weights)), strict=True)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = model.to(device=device, dtype=torch.float32).eval()

    n = len(input_ids)
    p_logits = np.empty(n, dtype=np.float32)
    err_logits = np.empty((n, len(TYPES)), dtype=np.float32)
    with torch.no_grad():
        for i in range(0, n, batch_size):
            ids = torch.from_numpy(input_ids[i:i + batch_size]).to(device=device, dtype=torch.long)
            mask = torch.from_numpy(attention_mask[i:i + batch_size]).to(device=device, dtype=torch.long)
            p_out, err_out = model(ids, mask)
            p_logits[i:i + len(ids)] = p_out.float().cpu().numpy()
            err_logits[i:i + len(ids)] = err_out.float().cpu().numpy()
    return p_logits, err_logits


def apply_thresholds(probs, levels, thresholds):
    g = thresholds["global"]
    per_level = thresholds.get("per_level", {})
    verdicts = []
    for prob, lv in zip(probs, levels):
        th = per_level.get(lv, g)
        if prob >= th["accept"]:
            verdicts.append("accept")
        elif prob < th["reject"]:
            verdicts.append("reject")
        else:
            verdicts.append("unsure")
    return verdicts


def group_metrics(idxs, labels, err_types, verdicts, pred_errs):
    n = len(idxs)
    ok_idxs = [i for i in idxs if labels[i] == 1]
    bad_idxs = [i for i in idxs if labels[i] == 0]
    ok_acc = sum(verdicts[i] == "accept" for i in ok_idxs)
    bad_rej = sum(verdicts[i] == "reject" for i in bad_idxs)
    unsure = sum(verdicts[i] == "unsure" for i in idxs)
    caught_typed = [i for i in bad_idxs if verdicts[i] == "reject" and err_types[i] >= 0]
    right_type = sum(pred_errs[i] == err_types[i] for i in caught_typed)
    return {
        "n": n,
        "n_ok": len(ok_idxs),
        "n_bad": len(bad_idxs),
        "correct_accepted": ok_acc / len(ok_idxs) if ok_idxs else None,
        "wrong_caught": bad_rej / len(bad_idxs) if bad_idxs else None,
        "unsure": unsure / n if n else None,
        "right_error_type": right_type / len(caught_typed) if caught_typed else None,
    }


def load_cards(cards_arg=None):
    if cards_arg:
        return {c["point_id"]: c for c in read_jsonl(resolve_path(cards_arg))}
    default_cards = ROOT / "data" / "cards.jsonl"
    if default_cards.exists():
        return {c["point_id"]: c for c in read_jsonl(default_cards)}
    repo = ROOT.parent.parent
    cards = {}
    for lv in ("n5", "n4", "n3", "n2", "n1"):
        data = json.loads((repo / "content" / f"{lv}.json").read_text(encoding="utf-8"))
        for pt in data["points"]:
            cards[pt["id"]] = {
                "point_id": pt["id"],
                "level": pt.get("level", lv.upper()),
                "title": pt["title"],
                "meaning": pt["meaning"],
            }
    return cards


def tokenize_junk(handoff, run_meta, junk_rows, cards):
    from transformers import AutoTokenizer

    if (handoff / "tokenizer_config.json").exists() or (handoff / "tokenizer.json").exists():
        tok = AutoTokenizer.from_pretrained(handoff)
    else:
        kw = {"revision": run_meta.get("revision")} if run_meta.get("revision") else {}
        tok = AutoTokenizer.from_pretrained(run_meta["model"], **kw)
    if not tok.sep_token:
        raise SystemExit("Tokenizer has no sep_token")
    texts = [input_text(cards[r["point_id"]], r["text"], tok.sep_token) for r in junk_rows]
    enc = tok(texts, padding="max_length", truncation=True, max_length=MAX_LEN, return_tensors="np")
    return enc["input_ids"].astype(np.int32), enc["attention_mask"].astype(np.int32)


def junk_metrics(idxs, verdicts):
    n = len(idxs)
    accepted = sum(verdicts[i] == "accept" for i in idxs)
    unsure = sum(verdicts[i] == "unsure" for i in idxs)
    rejected = sum(verdicts[i] == "reject" for i in idxs)
    not_correct = n - accepted  # verdict is not correct ("accept")
    return {
        "n": n,
        "accepted": accepted,
        "unsure": unsure,
        "reject": rejected,
        "junk_rejected": not_correct / n if n else None,
    }


def evaluate_junk(probs, junk_rows, thresholds):
    levels = [r.get("level") or r["point_id"].split("-")[0].upper() for r in junk_rows]
    jtypes = [r.get("junk_type", "unknown") for r in junk_rows]
    verdicts = apply_thresholds(probs, levels, thresholds)
    all_idxs = list(range(len(junk_rows)))
    overall = junk_metrics(all_idxs, verdicts)
    type_groups = {}
    level_groups = {}
    for i in all_idxs:
        type_groups.setdefault(jtypes[i], []).append(i)
        level_groups.setdefault(levels[i], []).append(i)
    type_order = sorted(type_groups)
    level_order = [lv for lv in LEVELS if lv in level_groups] + sorted(lv for lv in level_groups if lv not in LEVELS)
    return {
        "overall": overall,
        "type_order": type_order,
        "by_type": {t: junk_metrics(type_groups[t], verdicts) for t in type_order},
        "level_order": level_order,
        "by_level": {lv: junk_metrics(level_groups[lv], verdicts) for lv in level_order},
        "verdicts": verdicts,
    }


def check_gate(overall, level_order, level_metrics, junk_overall=None):
    checks = [
        ("correct accepted >= 92%",
         overall["correct_accepted"] is not None and overall["correct_accepted"] + EPS >= 0.92,
         pct(overall["correct_accepted"])),
        ("wrong caught >= 85%",
         overall["wrong_caught"] is not None and overall["wrong_caught"] + EPS >= 0.85,
         pct(overall["wrong_caught"])),
        ("unsure <= 12%",
         overall["unsure"] is not None and overall["unsure"] - EPS <= 0.12,
         pct(overall["unsure"])),
        ("right error type when caught >= 70%",
         overall["right_error_type"] is not None and overall["right_error_type"] + EPS >= 0.70,
         pct(overall["right_error_type"])),
    ]
    for lv in level_order:
        m = level_metrics[lv]
        gap = LEVEL_GAP.get(lv, 0.05)
        ok_pass = (
            overall["correct_accepted"] is not None
            and m["correct_accepted"] is not None
            and (overall["correct_accepted"] - m["correct_accepted"]) <= gap + EPS
        )
        checks.append((
            f"{lv} correct accepted >= overall - {round(gap*100)}pp",
            ok_pass,
            f"{pct(m['correct_accepted'])} (overall {pct(overall['correct_accepted'])})",
        ))
        bad_pass = (
            overall["wrong_caught"] is not None
            and m["wrong_caught"] is not None
            and (overall["wrong_caught"] - m["wrong_caught"]) <= gap + EPS
        )
        checks.append((
            f"{lv} wrong caught >= overall - {round(gap*100)}pp",
            bad_pass,
            f"{pct(m['wrong_caught'])} (overall {pct(overall['wrong_caught'])})",
        ))
    if junk_overall is not None:
        checks.append((
            f"junk rejected >= {round(JUNK_GATE * 100)}%",
            junk_overall["junk_rejected"] is not None and junk_overall["junk_rejected"] + EPS >= JUNK_GATE,
            pct(junk_overall["junk_rejected"]),
        ))
    return checks


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--handoff", required=True)
    a.add_argument("--version", default=None)
    a.add_argument("--torch", action="store_true")
    a.add_argument("--val", default=None)
    a.add_argument("--junk", default=None, help="junk eval jsonl; defaults to data/junk_eval.jsonl when it exists")
    a.add_argument("--cards", default=None, help="optional cards.jsonl for tokenizing junk eval")
    a.add_argument("--batch", type=int, default=64)
    a = a.parse_args()

    handoff = resolve_path(a.handoff)
    run_meta = json.loads((handoff / "run.json").read_text(encoding="utf-8"))
    thresholds = json.loads((handoff / "thresholds.json").read_text(encoding="utf-8"))
    version = a.version or run_meta["run"]

    with np.load(handoff / "val_inputs.npz", allow_pickle=False) as val_npz:
        input_ids = val_npz["input_ids"]
        attention_mask = val_npz["attention_mask"]
        labels = val_npz["label"].astype(np.int8)
        err_types = val_npz["error_type"].astype(np.int8)
        levels = [str(x) for x in val_npz["level"].tolist()]
        sources = [str(x) for x in val_npz["source"].tolist()]
    n = len(labels)
    assert n > 0, "val_inputs.npz is empty"
    assert input_ids.shape == (n, MAX_LEN) and attention_mask.shape == (n, MAX_LEN), (
        f"expected shape ({n}, {MAX_LEN}), got {input_ids.shape} / {attention_mask.shape}"
    )

    val_rows = None
    if a.val:
        val_rows = read_jsonl(resolve_path(a.val))
        assert len(val_rows) == n, f"--val row count ({len(val_rows)}) != val_inputs.npz ({n})"

    junk_path = None
    if a.junk:
        junk_path = resolve_path(a.junk)
        if not junk_path.exists():
            raise SystemExit(f"Junk eval file not found: {junk_path}")
    elif a.junk is None:
        default_junk = ROOT / "data" / "junk_eval.jsonl"
        if default_junk.exists():
            junk_path = default_junk

    junk_rows = None
    if junk_path is not None:
        junk_rows = read_jsonl(junk_path)
        assert len(junk_rows) > 0, f"junk eval file is empty: {junk_path}"
        cards = load_cards(a.cards)
        junk_ids, junk_mask = tokenize_junk(handoff, run_meta, junk_rows, cards)
        all_input_ids = np.concatenate([input_ids, junk_ids], axis=0)
        all_attention_mask = np.concatenate([attention_mask, junk_mask], axis=0)
    else:
        all_input_ids, all_attention_mask = input_ids, attention_mask

    if a.torch:
        all_p_logits, all_err_logits = predict_torch(handoff, run_meta, all_input_ids, all_attention_mask, batch_size=a.batch)
        backend = "PyTorch (fp32)"
    else:
        mlpackage = ROOT / "out" / version / "KaeruGrader.mlpackage"
        all_p_logits, all_err_logits = predict_coreml(mlpackage, all_input_ids, all_attention_mask)
        backend = "Core ML"

    p_logits, err_logits = all_p_logits[:n], all_err_logits[:n]
    junk_p_logits = all_p_logits[n:] if junk_rows is not None else None

    temp = float(thresholds["temperature"])
    assert temp > 0, f"temperature must be > 0, got {temp}"
    probs = sigmoid(p_logits / temp)
    pred_errs = np.argmax(err_logits, axis=-1).astype(np.int8)
    verdicts = apply_thresholds(probs, levels, thresholds)

    junk_eval = None
    if junk_rows is not None:
        junk_probs = sigmoid(junk_p_logits / temp)
        junk_eval = evaluate_junk(junk_probs, junk_rows, thresholds)

    all_idxs = list(range(n))
    overall = group_metrics(all_idxs, labels, err_types, verdicts, pred_errs)

    cm = {k: {v: 0 for v in ("accept", "unsure", "reject")} for k in ("correct", "wrong")}
    for lbl, v in zip(labels, verdicts):
        cm["correct" if lbl == 1 else "wrong"][v] += 1

    level_groups = {}
    source_groups = {}
    for i in range(n):
        level_groups.setdefault(levels[i], []).append(i)
        source_groups.setdefault(sources[i], []).append(i)
    level_order = [lv for lv in LEVELS if lv in level_groups] + sorted(lv for lv in level_groups if lv not in LEVELS)
    level_metrics = {lv: group_metrics(level_groups[lv], labels, err_types, verdicts, pred_errs) for lv in level_order}
    source_order = sorted(source_groups)
    source_metrics = {src: group_metrics(source_groups[src], labels, err_types, verdicts, pred_errs) for src in source_order}

    false_rejects = sorted((i for i in range(n) if labels[i] == 1 and verdicts[i] == "reject"), key=lambda i: probs[i])[:50]
    checks = check_gate(overall, level_order, level_metrics, junk_eval["overall"] if junk_eval else None)
    gate_passed = all(ok for _, ok, _ in checks)

    per_level_th = thresholds.get("per_level", {})
    g_th = thresholds["global"]
    lines = [
        f"# Evaluation `{version}` ({backend})",
        "",
        f"- Run: `{run_meta['run']}` (`{run_meta.get('size', '?')}`, `{run_meta.get('model', '?')}`)",
        f"- Validation rows: {n} (correct {overall['n_ok']}, wrong {overall['n_bad']})",
        *(
            [f"- Junk eval rows: {junk_eval['overall']['n']} (`{junk_path}`)"]
            if junk_eval is not None
            else []
        ),
        f"- Temperature: `{temp:.4f}`; global thresholds: accept `{g_th['accept']:.4f}`, reject `{g_th['reject']:.4f}`",
        "",
        "## Overall",
        "",
        "| metric | value |",
        "|---|---|",
        f"| correct accepted | {pct(overall['correct_accepted'])} |",
        f"| wrong caught | {pct(overall['wrong_caught'])} |",
        f"| unsure | {pct(overall['unsure'])} |",
        f"| right error type when caught | {pct(overall['right_error_type'])} |",
        *(
            [f"| junk rejected | {pct(junk_eval['overall']['junk_rejected'])} |"]
            if junk_eval is not None
            else []
        ),
        "",
        "## Confusion matrix",
        "",
        "| label \\ verdict | accept | unsure | reject | total |",
        "|---|---|---|---|---|",
        f"| correct | {cm['correct']['accept']} | {cm['correct']['unsure']} | {cm['correct']['reject']} | {overall['n_ok']} |",
        f"| wrong | {cm['wrong']['accept']} | {cm['wrong']['unsure']} | {cm['wrong']['reject']} | {overall['n_bad']} |",
        f"| total | {cm['correct']['accept'] + cm['wrong']['accept']} | {cm['correct']['unsure'] + cm['wrong']['unsure']} | {cm['correct']['reject'] + cm['wrong']['reject']} | {n} |",
        "",
        "## Per-level",
        "",
        "| level | n | correct | wrong | correct accepted | wrong caught | unsure | right error type | thresholds |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for lv in level_order:
        m = level_metrics[lv]
        th_src = "per-level" if lv in per_level_th else "global"
        lines.append(
            f"| {lv} | {m['n']} | {m['n_ok']} | {m['n_bad']} | {pct(m['correct_accepted'])} | "
            f"{pct(m['wrong_caught'])} | {pct(m['unsure'])} | {pct(m['right_error_type'])} | {th_src} |"
        )

    lines += [
        "",
        "## Per-source",
        "",
        "| source | n | correct | wrong | correct accepted | wrong caught | unsure | right error type |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for src in source_order:
        m = source_metrics[src]
        lines.append(
            f"| {md_cell(src)} | {m['n']} | {m['n_ok']} | {m['n_bad']} | {pct(m['correct_accepted'])} | "
            f"{pct(m['wrong_caught'])} | {pct(m['unsure'])} | {pct(m['right_error_type'])} |"
        )

    lines += ["", "## 50 worst false-rejects", ""]
    if not false_rejects:
        lines.append("No false-rejects.")
    elif val_rows is not None:
        lines += ["| # | row | level | source | p | point_id | text |", "|---|---|---|---|---|---|---|"]
        for rank, i in enumerate(false_rejects, 1):
            r = val_rows[i]
            lines.append(
                f"| {rank} | {i} | {levels[i]} | {md_cell(sources[i])} | {probs[i]:.4f} | "
                f"{md_cell(r.get('point_id', ''))} | {md_cell(r.get('text', ''))} |"
            )
    else:
        lines += ["| # | row | level | source | p |", "|---|---|---|---|---|"]
        for rank, i in enumerate(false_rejects, 1):
            lines.append(f"| {rank} | {i} | {levels[i]} | {md_cell(sources[i])} | {probs[i]:.4f} |")

    if junk_eval is not None:
        jo = junk_eval["overall"]
        lines += [
            "",
            "## Junk evaluation",
            "",
            f"Overall junk rejected (verdict != accept): **{pct(jo['junk_rejected'])}** "
            f"(n={jo['n']}, reject={jo['reject']}, unsure={jo['unsure']}, accept={jo['accepted']}).",
            "",
            "### Junk by type",
            "",
            "| junk_type | n | junk rejected | reject | unsure | accept |",
            "|---|---|---|---|---|---|",
        ]
        for jt in junk_eval["type_order"]:
            m = junk_eval["by_type"][jt]
            lines.append(
                f"| {md_cell(jt)} | {m['n']} | {pct(m['junk_rejected'])} | {m['reject']} | {m['unsure']} | {m['accepted']} |"
            )
        lines += [
            "",
            "### Junk by level",
            "",
            "| level | n | junk rejected | reject | unsure | accept |",
            "|---|---|---|---|---|---|",
        ]
        for lv in junk_eval["level_order"]:
            m = junk_eval["by_level"][lv]
            lines.append(
                f"| {lv} | {m['n']} | {pct(m['junk_rejected'])} | {m['reject']} | {m['unsure']} | {m['accepted']} |"
            )

    lines += ["", "## Release gate", "", "| check | result | value |", "|---|---|---|"]
    for name, ok, detail in checks:
        lines.append(f"| {name} | {'PASS' if ok else 'FAIL'} | {detail} |")
    lines += ["", GATE_PASS_LINE if gate_passed else GATE_FAIL_LINE, ""]

    report_name = f"eval-{version}-torch.md" if a.torch else f"eval-{version}.md"
    report_path = ROOT / "reports" / report_name
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text("\n".join(lines), encoding="utf-8")

    for name, ok, detail in checks:
        print(f"{'PASS' if ok else 'FAIL'}  {name}: {detail}")
    print(GATE_PASS_LINE if gate_passed else GATE_FAIL_LINE)
    print(f"Report written to {report_path}")
    sys.exit(0 if gate_passed else 1)


if __name__ == "__main__":
    main()
