"""Tests for 04b_junk.py, 04c_junk_eval.py, shared junk helpers, and 13_evaluate.py junk gating."""
import importlib.util
import random
import re
import sys
from pathlib import Path

import fugashi
import numpy as np
import pytest

ROOT = Path(__file__).resolve().parent.parent


def load_script(name: str):
    spec = importlib.util.spec_from_file_location("script_" + name, ROOT / f"scripts/{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


sys.path.insert(0, str(ROOT / "src"))
import junk as J  # noqa: E402

B = load_script("04b_junk")
C = load_script("04c_junk_eval")
E = load_script("13_evaluate")
TAGGER = fugashi.Tagger()

FIXTURE_POSITIVES = [
    {"id": "k-n5-desu-1", "text": "学生です。", "point_id": "n5-desu", "source": "kaeru"},
    {"id": "k-n5-desu-2", "text": "田中さんは先生です。", "point_id": "n5-desu", "source": "kaeru"},
    {"id": "k-n5-desu-3", "text": "今日はいい天気です。", "point_id": "n5-desu", "source": "kaeru"},
    {"id": "k-n5-desu-4", "text": "猫はとても静かです。", "point_id": "n5-desu", "source": "kaeru"},
    {"id": "t100#n5-desu", "text": "この本は図書館の机の上にあります、大切です。", "point_id": "n5-desu", "source": "tatoeba"},
    {"id": "t101#n5-desu", "text": "友達の車は新しいです。", "point_id": "n5-desu", "source": "tatoeba"},
    {"id": "t102#n5-desu", "text": "あの山は日本で一番高いです。", "point_id": "n5-desu", "source": "tatoeba"},
    {"id": "t103#n5-desu", "text": "私は毎日公園を走ります、健康が大事です。", "point_id": "n5-desu", "source": "tatoeba"},
    {"id": "t104#n5-desu", "text": "母は料理が上手です。", "point_id": "n5-desu", "source": "tatoeba"},
    {"id": "t105#n5-desu", "text": "兄は銀行で働いています、親切です。", "point_id": "n5-desu", "source": "tatoeba"},
    {"id": "k-n3-sae-ba-1", "text": "これさえ勉強すればテストに合格できる。", "point_id": "n3-sae-ba", "source": "kaeru"},
    {"id": "k-n3-sae-ba-2", "text": "時間さえあれば本をゆっくり読むのに。", "point_id": "n3-sae-ba", "source": "kaeru"},
    {"id": "k-n3-sae-ba-3", "text": "お金さえあれば旅行に行ける。", "point_id": "n3-sae-ba", "source": "kaeru"},
    {"id": "t200#n3-sae-ba", "text": "健康さえあれば毎日が楽しい。", "point_id": "n3-sae-ba", "source": "tatoeba"},
    {"id": "t201#n3-sae-ba", "text": "薬さえ飲めば熱が下がる。", "point_id": "n3-sae-ba", "source": "tatoeba"},
    {"id": "t202#n3-sae-ba", "text": "水さえあれば生きられる。", "point_id": "n3-sae-ba", "source": "tatoeba"},
    {"id": "t203#n3-sae-ba", "text": "努力さえすれば夢が叶う。", "point_id": "n3-sae-ba", "source": "tatoeba"},
    {"id": "t204#n3-sae-ba", "text": "地図さえ見れば道がわかる。", "point_id": "n3-sae-ba", "source": "tatoeba"},
    {"id": "t205#n3-sae-ba", "text": "電話さえすれば友達が来る。", "point_id": "n3-sae-ba", "source": "tatoeba"},
    {"id": "t206#n3-sae-ba", "text": "切符さえ買えば電車に乗れる。", "point_id": "n3-sae-ba", "source": "tatoeba"},
    {"id": "k-n2-ageku-1", "text": "さんざん迷ったあげく、車をやめた。", "point_id": "n2-ageku", "source": "kaeru"},
    {"id": "k-n2-ageku-2", "text": "口論のあげく、けがをした。", "point_id": "n2-ageku", "source": "kaeru"},
    {"id": "t300#n2-ageku", "text": "長い議論のあげく、計画が中止になった。", "point_id": "n2-ageku", "source": "tatoeba"},
    {"id": "t301#n2-ageku", "text": "夜遅くまで働いたあげく、風邪を引いた。", "point_id": "n2-ageku", "source": "tatoeba"},
    {"id": "t302#n2-ageku", "text": "一時間待ったあげく、電車が止まった。", "point_id": "n2-ageku", "source": "tatoeba"},
    {"id": "t303#n2-ageku", "text": "何度も失敗したあげく、試験に受かった。", "point_id": "n2-ageku", "source": "tatoeba"},
    {"id": "t304#n2-ageku", "text": "悩んだあげく、東京で働くことにした。", "point_id": "n2-ageku", "source": "tatoeba"},
    {"id": "t305#n2-ageku", "text": "走ったあげく、財布を落とした。", "point_id": "n2-ageku", "source": "tatoeba"},
    {"id": "t306#n2-ageku", "text": "探したあげく、机の下で見つけた。", "point_id": "n2-ageku", "source": "tatoeba"},
    {"id": "t307#n2-ageku", "text": "考えたあげく、手紙を書いた。", "point_id": "n2-ageku", "source": "tatoeba"},
]

FIXTURE_TITLE_KANA = [
    ("n5-desu", "です"),
    ("n3-sae-ba", "さえ"),
    ("n2-ageku", "あげく"),
    ("n2-bakari-ni", "ばかりに"),
    ("n4-te-shimau", "てしまう"),
    ("n5-ja-arimasen", "じゃありません"),
]


def test_04b_deterministic_and_order_independent():
    rows1 = B.generate_junk(FIXTURE_POSITIVES, TAGGER, rate=1.0, seed=12345)
    rows2 = B.generate_junk(FIXTURE_POSITIVES, TAGGER, rate=1.0, seed=12345)
    rows_rev = B.generate_junk(list(reversed(FIXTURE_POSITIVES)), TAGGER, rate=1.0, seed=12345)
    assert len(rows1) == len(FIXTURE_POSITIVES)
    assert rows1 == rows2 == rows_rev


def test_04c_deterministic():
    rows1 = C.generate_eval_junk(
        FIXTURE_POSITIVES, TAGGER, title_kana=FIXTURE_TITLE_KANA, size=50, seed=99999, val_fraction=0.3, split_seed=12345
    )
    rows2 = C.generate_eval_junk(
        FIXTURE_POSITIVES, TAGGER, title_kana=FIXTURE_TITLE_KANA, size=50, seed=99999, val_fraction=0.3, split_seed=12345
    )
    assert len(rows1) > 0
    assert rows1 == rows2


def test_04b_and_04c_never_equal_any_positive():
    # Include bare target forms as positives to verify the collision filter rejects them.
    positives = [
        *FIXTURE_POSITIVES,
        {"id": "k-n5-desu-bare1", "text": "です", "point_id": "n5-desu", "source": "kaeru"},
        {"id": "k-n5-desu-bare2", "text": "です。", "point_id": "n5-desu", "source": "kaeru"},
    ]
    pos_by_point: dict[str, set[str]] = {}
    for p in positives:
        pos_by_point.setdefault(p["point_id"], set()).add(p["text"])

    b_rows = B.generate_junk(positives, TAGGER, rate=1.0, seed=12345)
    c_rows = C.generate_eval_junk(
        positives, TAGGER, title_kana=FIXTURE_TITLE_KANA, size=50, seed=99999, val_fraction=0.4, split_seed=12345
    )
    assert b_rows and c_rows
    for r in [*b_rows, *c_rows]:
        assert r["text"] not in pos_by_point[r["point_id"]]


def test_source_id_is_parent_id_and_row_schema_and_at_most_one_per_positive():
    parent_by_id = {p["id"]: p for p in FIXTURE_POSITIVES}
    b_rows = B.generate_junk(FIXTURE_POSITIVES, TAGGER, rate=1.0, seed=12345)
    c_rows = C.generate_eval_junk(
        FIXTURE_POSITIVES, TAGGER, title_kana=FIXTURE_TITLE_KANA, size=50, seed=99999, val_fraction=0.3, split_seed=12345
    )
    # At most one junk row per positive in 04b
    b_parents = [r["source_id"] for r in b_rows]
    assert len(b_parents) == len(set(b_parents))

    for r in [*b_rows, *c_rows]:
        assert r["source_id"] in parent_by_id
        parent = parent_by_id[r["source_id"]]
        assert r["point_id"] == parent["point_id"]
        assert r["level"] == J.level_of(parent["point_id"])
        assert r["label"] == "incorrect"
        assert r["error_type"] == "ungrammatical"
        assert r["source"] == "junk"
        assert r["id"].startswith(f"junk-{r['junk_type']}-")
        assert re.fullmatch(r"junk-[a-z_]+-[0-9a-f]{8}", r["id"])


def test_eval_parents_are_only_val_parents_split_groups():
    val_idxs = J.split_groups(FIXTURE_POSITIVES, val_fraction=0.3, seed=12345)
    val_ids = {FIXTURE_POSITIVES[i]["id"] for i in val_idxs}
    train_ids = {p["id"] for p in FIXTURE_POSITIVES} - val_ids
    assert val_ids and train_ids

    c_rows = C.generate_eval_junk(
        FIXTURE_POSITIVES, TAGGER, title_kana=FIXTURE_TITLE_KANA, size=50, seed=99999, val_fraction=0.3, split_seed=12345
    )
    assert c_rows
    assert {r["source_id"] for r in c_rows} <= val_ids
    assert {r["source_id"] for r in c_rows}.isdisjoint(train_ids)


def test_eval_parents_are_only_val_parents_from_val_jsonl():
    explicit_val = [
        {"id": "k-n5-desu-1~conn", "source_id": "k-n5-desu-1", "point_id": "n5-desu", "level": "N5"},
        {"id": "t200#n3-sae-ba", "source_id": "t200#n3-sae-ba", "point_id": "n3-sae-ba", "level": "N3"},
        {"id": "t300#n2-ageku~kana", "source_id": "t300#n2-ageku", "point_id": "n2-ageku", "level": "N2"},
    ]
    allowed = {r["source_id"] for r in explicit_val}
    c_rows = C.generate_eval_junk(
        FIXTURE_POSITIVES, TAGGER, val_rows=explicit_val, title_kana=FIXTURE_TITLE_KANA, size=50, seed=99999
    )
    assert len(c_rows) == 3
    assert {r["source_id"] for r in c_rows} == allowed


def test_split_groups_keeps_shared_group_key_together():
    rows = [
        {"id": "t999#n5-desu", "point_id": "n5-desu"},
        {"id": "t999#n5-wa-topic", "point_id": "n5-wa-topic"},
        {"id": "t999#n5-desu~kana", "source_id": "t999#n5-desu", "point_id": "n5-desu"},
        *[{"id": f"t{i}#n5-desu", "point_id": "n5-desu"} for i in range(20)],
    ]
    val_idxs = J.split_groups(rows, val_fraction=0.3, seed=20261204)
    in_val = [i in val_idxs for i in (0, 1, 2)]
    assert len(set(in_val)) == 1  # all three share groupKey "t999" in level N5


def test_eval_only_types_never_appear_in_04b():
    rows = B.generate_junk(FIXTURE_POSITIVES, TAGGER, rate=1.0, seed=12345)
    seen_types = {r["junk_type"] for r in rows}
    assert seen_types <= set(J.TRAIN_TYPES)
    assert "repeat" not in seen_types
    assert "lesson_kana" not in seen_types


def test_04c_produces_all_seven_types_including_repeat_and_lesson_kana():
    rows = C.generate_eval_junk(
        FIXTURE_POSITIVES, TAGGER, title_kana=FIXTURE_TITLE_KANA, size=50, seed=99999, val_fraction=0.5, split_seed=12345
    )
    seen_types = {r["junk_type"] for r in rows}
    assert "repeat" in seen_types
    assert "lesson_kana" in seen_types
    assert seen_types <= set(J.EVAL_TYPES)


def test_individual_generators():
    r = random.Random(42)

    # bare
    bare = J.make_bare("さえあれば", r)
    assert bare in ("さえあれば", "さえあれば。")

    # kana_pad
    pad = J.make_kana_pad("です", r)
    assert "です" in pad and len(pad.rstrip("。")) >= len("です") + 2

    # shuffle keeps span intact and differs from original
    text = "これさえ勉強すればテストに合格できる。"
    tokens = J.tokenize(TAGGER, text)
    shuf = J.make_shuffle(text, tokens, (2, 10), r)  # "さえ勉強すれば" -> (2, 9)
    assert shuf is not None and shuf != text and text[2:10] in shuf
    # single-unit shuffle returns None
    assert J.make_shuffle("です", J.tokenize(TAGGER, "です"), (0, 2), r) is None

    # salad uses words from other positives
    donors = J.build_donor_pool(FIXTURE_POSITIVES, TAGGER, seed=1)
    salad = J.make_salad("です", "k-n5-desu-1", donors, r)
    assert salad is not None and "です" in salad and len(salad.rstrip("。")) > len("です")
    assert J.make_salad("です", "only-one", [("only-one", ["猫", "犬"])], r) is None

    # truncate cuts after case particle after span only when predicate is dropped
    t_text = "これさえ勉強すればテストに合格できる。"
    t_tokens = J.tokenize(TAGGER, t_text)
    trunc = J.make_truncate(t_text, t_tokens, (2, 9), r)
    assert trunc == "これさえ勉強すればテストに"
    # no case particle after span -> None
    s_text = "学生です。"
    assert J.make_truncate(s_text, J.tokenize(TAGGER, s_text), (2, 4), r) is None
    # particle with no predicate after it -> None
    np_text = "これさえ勉強すればテストに。"
    assert J.make_truncate(np_text, J.tokenize(TAGGER, np_text), (2, 9), r) is None

    # repeat
    rep = J.make_repeat("です", r)
    assert rep in ("ですです", "ですです。", "ですですです", "ですですです。")

    # lesson_kana uses another point's title kana
    lk = J.make_lesson_kana("です", "n5-desu", FIXTURE_TITLE_KANA, r)
    assert lk is not None and "です" in lk
    other_kanas = {k for pid, k in FIXTURE_TITLE_KANA if pid != "n5-desu"}
    assert any(k in lk for k in other_kanas)


def test_evaluate_junk_metrics_and_gate():
    assert E.JUNK_GATE == 0.95
    thresholds = {
        "temperature": 1.0,
        "global": {"accept": 0.5, "reject": 0.4},
        "per_level": {
            "N5": {"accept": 0.5, "reject": 0.3},
            "N3": {"accept": 0.6, "reject": 0.4},
        },
    }
    junk_rows = [
        {"point_id": "n5-desu", "level": "N5", "junk_type": "bare"},     # prob 0.1 -> reject
        {"point_id": "n5-desu", "level": "N5", "junk_type": "kana_pad"}, # prob 0.4 -> unsure (not correct!)
        {"point_id": "n3-sae-ba", "level": "N3", "junk_type": "bare"},   # prob 0.55 -> unsure (<0.6 per-level!)
        {"point_id": "n3-sae-ba", "level": "N3", "junk_type": "repeat"}, # prob 0.8 -> accept (leak!)
    ]
    probs = np.array([0.1, 0.4, 0.55, 0.8])
    res = E.evaluate_junk(probs, junk_rows, thresholds)

    assert res["verdicts"] == ["reject", "unsure", "unsure", "accept"]
    assert res["overall"]["junk_rejected"] == pytest.approx(0.75)
    assert res["by_type"]["bare"]["junk_rejected"] == pytest.approx(1.0)
    assert res["by_type"]["repeat"]["junk_rejected"] == pytest.approx(0.0)
    assert res["by_level"]["N5"]["junk_rejected"] == pytest.approx(1.0)
    assert res["by_level"]["N3"]["junk_rejected"] == pytest.approx(0.5)

    overall_val = {"correct_accepted": 0.97, "wrong_caught": 0.97, "unsure": 0.01, "right_error_type": 0.95}
    level_metrics = {"N5": overall_val}

    fail_checks = E.check_gate(overall_val, ["N5"], level_metrics, junk_overall={"junk_rejected": 0.94})
    junk_check_fail = [c for c in fail_checks if c[0] == "junk rejected >= 95%"]
    assert len(junk_check_fail) == 1 and junk_check_fail[0][1] is False

    pass_checks = E.check_gate(overall_val, ["N5"], level_metrics, junk_overall={"junk_rejected": 0.95})
    junk_check_pass = [c for c in pass_checks if c[0] == "junk rejected >= 95%"]
    assert len(junk_check_pass) == 1 and junk_check_pass[0][1] is True
