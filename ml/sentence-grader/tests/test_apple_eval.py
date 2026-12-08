"""Unit tests for the Apple FoundationModels comparison sampler and report math."""
import importlib
import importlib.util
import json
import sys
from collections import Counter
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.grader import LEVELS, TYPES  # noqa: E402

sampler = importlib.import_module("scripts.16_apple_sample")


def _load_report_module():
    report_path = ROOT / "apple-eval" / "report.py"
    spec = importlib.util.spec_from_file_location("apple_eval_report", report_path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


report = _load_report_module()


def _make_val_pool():
    rows = []
    idx = 0
    for lv in LEVELS:
        for j in range(20):
            idx += 1
            rows.append(
                {
                    "id": f"val-{lv}-ok-{j:02d}",
                    "text": f"文{idx}。",
                    "point_id": f"{lv.lower()}-pt",
                    "level": lv,
                    "label": "correct",
                    "error_type": None,
                }
            )
        for et in TYPES:
            for j in range(4):
                idx += 1
                rows.append(
                    {
                        "id": f"val-{lv}-{et}-{j:02d}",
                        "text": f"誤文{idx}。",
                        "point_id": f"{lv.lower()}-pt",
                        "level": lv,
                        "label": "incorrect",
                        "error_type": et,
                    }
                )
    return rows


def test_stratified_sample_val_deterministic_and_balanced():
    pool = _make_val_pool()
    s1 = sampler.stratified_sample_val(pool, n=100, seed=42)
    s2 = sampler.stratified_sample_val(list(reversed(pool)), n=100, seed=42)
    s3 = sampler.stratified_sample_val(pool, n=100, seed=99)

    assert len(s1) == 100
    assert [r["id"] for r in s1] == [r["id"] for r in s2]
    assert {r["id"] for r in s1} != {r["id"] for r in s3}

    lv_counts = Counter(r["level"] for r in s1)
    assert all(lv_counts[lv] == 20 for lv in LEVELS)

    for lv in LEVELS:
        lv_rows = [r for r in s1 if r["level"] == lv]
        assert sum(r["label"] == "correct" for r in lv_rows) == 10
        assert sum(r["label"] == "incorrect" for r in lv_rows) == 10

    et_counts = Counter(r["error_type"] for r in s1 if r["label"] == "incorrect")
    assert set(et_counts.keys()) == set(TYPES)
    # 50 wrong rows across 7 error types -> each gets 7 or 8
    assert min(et_counts.values()) >= 7
    assert max(et_counts.values()) <= 8


def test_stratified_sample_val_waterfills_scarce_strata():
    rows = [
        {"id": "n5-ok-1", "text": "a", "point_id": "n5-a", "level": "N5", "label": "correct", "error_type": None},
        {"id": "n5-bad-1", "text": "b", "point_id": "n5-a", "level": "N5", "label": "incorrect", "error_type": "meaning"},
        {"id": "n5-bad-2", "text": "c", "point_id": "n5-a", "level": "N5", "label": "incorrect", "error_type": "meaning"},
    ]
    for i in range(15):
        rows.append(
            {"id": f"n4-ok-{i}", "text": "ok", "point_id": "n4-a", "level": "N4", "label": "correct", "error_type": None}
        )
    for et in ("connection", "particle", "register"):
        for i in range(5):
            rows.append(
                {"id": f"n4-{et}-{i}", "text": "bad", "point_id": "n4-a", "level": "N4", "label": "incorrect", "error_type": et}
            )

    sampled = sampler.stratified_sample_val(rows, n=20, seed=7)
    assert len(sampled) == 20
    lv_counts = Counter(r["level"] for r in sampled)
    # N5 only had 3 rows; remaining 17 come from N4
    assert lv_counts["N5"] == 3
    assert lv_counts["N4"] == 17
    n4_bad_ets = Counter(r["error_type"] for r in sampled if r["level"] == "N4" and r["label"] == "incorrect")
    assert set(n4_bad_ets.keys()) == {"connection", "particle", "register"}
    assert max(n4_bad_ets.values()) - min(n4_bad_ets.values()) <= 1


def test_stratified_sample_junk_and_build_sample_row():
    junk_pool = []
    for lv in ("N5", "N4", "N3"):
        for jt in ("shuffle", "kana_pad", "repeat"):
            for i in range(3):
                junk_pool.append(
                    {
                        "id": f"junk-{lv}-{jt}-{i}",
                        "text": "あああ",
                        "point_id": f"{lv.lower()}-desu",
                        "level": lv,
                        "label": "incorrect",
                        "error_type": "ungrammatical",
                        "junk_type": jt,
                    }
                )

    s1 = sampler.stratified_sample_junk(junk_pool, n=9, seed=11)
    s2 = sampler.stratified_sample_junk(list(reversed(junk_pool)), n=9, seed=11)
    assert len(s1) == 9
    assert [r["id"] for r in s1] == [r["id"] for r in s2]
    assert Counter(r["level"] for r in s1) == {"N5": 3, "N4": 3, "N3": 3}
    assert Counter(r["junk_type"] for r in s1) == {"shuffle": 3, "kana_pad": 3, "repeat": 3}

    card = {
        "point_id": "n5-desu",
        "level": "N5",
        "title": "です",
        "meaning": "to be, polite",
        "target_forms": ["です"],
        "structure": ["Noun + です", "な-adj + です", "い-adj + です", "extra ignored"],
    }
    row = sampler.build_sample_row(s1[0], card, is_junk=True)
    assert set(row.keys()) == {
        "id", "text", "point_id", "level", "title", "meaning",
        "target_forms", "structure", "label", "error_type",
    }
    assert row["label"] == "incorrect"
    assert row["error_type"] == "junk"
    assert row["target_forms"] == ["です"]
    assert row["structure"] == "Noun + です / な-adj + です / い-adj + です"
    assert sampler.short_structure("x" * 200, max_chars=20).endswith("…")
    assert len(sampler.short_structure("x" * 200, max_chars=20)) == 20


def test_report_percentile():
    assert report.percentile([], 0.5) is None
    assert report.percentile([42.0], 0.9) == 42.0
    assert report.percentile([10, 20, 30, 40], 0.5) == pytest.approx(25.0)
    assert report.percentile([100, 150, 200, 250, 300, 400, 500], 0.5) == pytest.approx(250.0)
    assert report.percentile([100, 150, 200, 250, 300, 400, 500], 0.9) == pytest.approx(440.0)


def _tiny_comparison_data():
    sample = [
        {"id": "v1", "text": "学生です。", "point_id": "n5-desu", "level": "N5", "label": "correct", "error_type": None},
        {"id": "v2", "text": "田中です。", "point_id": "n5-desu", "level": "N5", "label": "correct", "error_type": None},
        {"id": "v3", "text": "誤1。", "point_id": "n4-p", "level": "N4", "label": "incorrect", "error_type": "meaning"},
        {"id": "v4", "text": "誤2。", "point_id": "n4-p", "level": "N4", "label": "incorrect", "error_type": "particle"},
        {"id": "v5", "text": "誤3。", "point_id": "n4-p", "level": "N4", "label": "incorrect", "error_type": "register"},
        {"id": "v6", "text": "誤4。", "point_id": "n1-p", "level": "N1", "label": "incorrect", "error_type": "meaning"},
        {"id": "v7", "text": "正1。", "point_id": "n1-p", "level": "N1", "label": "correct", "error_type": None},
        {"id": "j1", "text": "あああです", "point_id": "n5-desu", "level": "N5", "label": "incorrect", "error_type": "junk"},
        {"id": "j2", "text": "エプです。", "point_id": "n4-p", "level": "N4", "label": "incorrect", "error_type": "junk"},
        {"id": "j3", "text": "ガタガタ。", "point_id": "n1-p", "level": "N1", "label": "incorrect", "error_type": "junk"},
    ]
    ours = [
        {"id": "v1", "verdict": "correct", "error_type": None, "p": 0.95},
        {"id": "v2", "verdict": "incorrect", "error_type": "meaning", "p": 0.12},
        {"id": "v3", "verdict": "incorrect", "error_type": "meaning", "p": 0.05},
        {"id": "v4", "verdict": "incorrect", "error_type": "particle", "p": 0.08},
        {"id": "v5", "verdict": "incorrect", "error_type": "register", "p": 0.10},
        {"id": "v6", "verdict": "incorrect", "error_type": "meaning", "p": 0.03},
        {"id": "v7", "verdict": "correct", "error_type": None, "p": 0.91},
        {"id": "j1", "verdict": "incorrect", "error_type": "ungrammatical", "p": 0.01},
        {"id": "j2", "verdict": "unsure", "error_type": "ungrammatical", "p": 0.50},
        {"id": "j3", "verdict": "incorrect", "error_type": "ungrammatical", "p": 0.02},
    ]
    apple = [
        {"id": "v1", "verdict": "correct", "error_type": None, "explanation": "Natural.", "ms": 100.0, "status": "ok", "error": None},
        {"id": "v2", "verdict": "correct", "error_type": None, "explanation": "Polite intro.", "ms": 200.0, "status": "ok", "error": None},
        {"id": "v3", "verdict": "incorrect", "error_type": "meaning", "explanation": "Wrong meaning.", "ms": 300.0, "status": "ok", "error": None},
        {"id": "v4", "verdict": "incorrect", "error_type": "ungrammatical", "explanation": "Grammar issue.", "ms": 400.0, "status": "ok", "error": None},
        {"id": "v5", "verdict": "correct", "error_type": None, "explanation": "Looks fine.", "ms": 500.0, "status": "ok", "error": None},
        {"id": "v6", "verdict": None, "error_type": None, "explanation": None, "ms": 50.0, "status": "refused", "error": "guardrailViolation"},
        {"id": "v7", "verdict": None, "error_type": None, "explanation": None, "ms": 60.0, "status": "error", "error": "decodingFailure"},
        {"id": "j1", "verdict": "incorrect", "error_type": "ungrammatical", "explanation": "Gibberish.", "ms": 150.0, "status": "ok", "error": None},
        {"id": "j2", "verdict": "correct", "error_type": None, "explanation": "Seems ok.", "ms": 250.0, "status": "ok", "error": None},
        {"id": "j3", "verdict": None, "error_type": None, "explanation": None, "ms": 40.0, "status": "refused", "error": "refusal"},
    ]
    return sample, ours, apple


def test_report_metrics_refusals_fallback_and_disagreements():
    sample, ours, apple = _tiny_comparison_data()
    res = report.evaluate_comparison(sample, ours, apple, max_disagreements=30)

    c = res["counts"]
    assert c["joined"] == 10
    assert c["answered"] == 7
    assert c["refused"] == 2
    assert c["error"] == 1
    assert c["no_answer"] == 3
    assert c["refusal_rate"] == pytest.approx(0.2)
    assert c["error_rate"] == pytest.approx(0.1)
    assert c["no_answer_rate"] == pytest.approx(0.3)

    assert res["latency"]["ok_median_ms"] == pytest.approx(250.0)
    assert res["latency"]["ok_p90_ms"] == pytest.approx(440.0)

    oa = res["overall"]["ours_answered"]
    aa = res["overall"]["apple_answered"]
    afb = res["overall"]["apple_fallback"]

    assert oa["correct_accepted"] == pytest.approx(0.5)
    assert oa["wrong_caught"] == pytest.approx(1.0)
    assert oa["error_type_acc"] == pytest.approx(1.0)
    assert oa["junk_rejected"] == pytest.approx(1.0)

    assert aa["correct_accepted"] == pytest.approx(1.0)
    assert aa["wrong_caught"] == pytest.approx(2 / 3)
    assert aa["error_type_acc"] == pytest.approx(0.5)
    assert aa["junk_rejected"] == pytest.approx(0.5)

    # With fallback on v6, v7, j3 -> Apple+FB picks up ours's correct calls
    assert afb["correct_accepted"] == pytest.approx(1.0)
    assert afb["wrong_caught"] == pytest.approx(3 / 4)
    assert afb["error_type_acc"] == pytest.approx(2 / 3)
    assert afb["junk_rejected"] == pytest.approx(2 / 3)

    # Per-level N1 had only refused/error rows
    n1 = res["by_level"]["N1"]
    assert n1["n_answered"] == 0
    assert n1["n_no_answer"] == 3
    assert n1["apple_answered"]["correct_accepted"] is None
    assert n1["apple_fallback"]["correct_accepted"] == pytest.approx(1.0)
    assert n1["apple_fallback"]["wrong_caught"] == pytest.approx(1.0)
    assert n1["apple_fallback"]["junk_rejected"] == pytest.approx(1.0)

    # Per-error-type check
    meaning = res["by_error_type"]["meaning"]
    assert meaning["n_answered"] == 1
    assert meaning["n_no_answer"] == 1
    assert meaning["apple_answered"]["wrong_caught"] == pytest.approx(1.0)
    assert meaning["apple_fallback"]["wrong_caught"] == pytest.approx(1.0)

    # Disagreements: 3 verdict disagreements (v2, v5, j2) + 1 error_type (v4); no refused/error rows
    assert res["total_verdict_disagreements"] == 3
    assert res["total_type_disagreements"] == 1
    dis_ids = [d["id"] for d in res["disagreements"]]
    assert set(dis_ids[:3]) == {"v2", "v5", "j2"}
    assert dis_ids[3] == "v4"
    assert not (set(dis_ids) & {"v6", "v7", "j3"})

    capped = report.evaluate_comparison(sample, ours, apple, max_disagreements=2)
    assert len(capped["disagreements"]) == 2


def test_generate_report_writes_markdown(tmp_path):
    sample, ours, apple = _tiny_comparison_data()

    def dump(name, rows):
        p = tmp_path / name
        p.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n", encoding="utf-8")
        return p

    sp = dump("sample.jsonl", sample)
    op = dump("ours.jsonl", ours)
    ap = dump("apple.jsonl", apple)
    out = tmp_path / "report.md"

    _, written = report.generate_report(sp, op, ap, out)
    text = written.read_text(encoding="utf-8")
    assert "# Apple FoundationModels vs. Kaeru Grader" in text
    assert "## Overall Comparison" in text
    assert "## Per-Level (Both Answered)" in text
    assert "## Per-Level (Apple + Fallback to Ours, All Matched)" in text
    assert "## Per Error Type" in text
    assert "## Disagreements" in text
    assert "Polite intro." in text
    assert "250.0 ms" in text
