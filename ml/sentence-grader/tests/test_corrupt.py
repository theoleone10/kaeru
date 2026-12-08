"""Every corruption operation and guard on small sentences. Needs node_modules (the target match runs the app's TypeScript)."""
import importlib.util
import sys
from pathlib import Path

import fugashi
import pytest

ROOT = Path(__file__).resolve().parent.parent


def load(name):
    spec = importlib.util.spec_from_file_location("step" + name[:2], ROOT / f"scripts/{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


sys.path.insert(0, str(ROOT / "src"))
C, K = load("04_corrupt"), load("03_kana")
TAGGER = fugashi.Tagger()


def run(point_id, text, **cfg):
    """All corruptions that survive the guards (not just the 1-2 drawn), as {(text, error_type, rule_id)}."""
    kept = []
    original, C.pick = C.pick, lambda row_id, cands: cands
    try:
        kept = C.corrupt([{"id": "x", "text": text, "point_id": point_id}], {point_id: cfg}, TAGGER)
    finally:
        C.pick = original
    return {r["text"]: (r["op"], r["error_type"], r["rule_id"]) for r in kept}


def conn(slot, frm, to):
    return [{"slot": slot, "from": frm.split(), "to": to.split()}]


@pytest.mark.parametrize("point, text, rule, expected", [
    ("n2-ageku", "さんざん迷ったあげく、やめた。", conn("before", "V-ta", "V-dict V-te"), {"さんざん迷うあげく、やめた。", "さんざん迷ってあげく、やめた。"}),
    ("n2-ageku", "口論のあげく、けがをした。", conn("before", "N-no", "N"), {"口論あげく、けがをした。"}),
    ("n2-mono-no", "便利なものの、高い。", conn("before", "Na-adj-na", "Na-adj-da"), {"便利だものの、高い。"}),
    ("n2-ge", "悲しげな顔だ。", conn("before", "I-adj-stem", "I-adj"), {"悲しいげな顔だ。"}),
    ("n3-saichuu", "食べている最中に電話が来た。", conn("before", "V-teiru", "V-ta V-te"), {"食べた最中に電話が来た。", "食べて最中に電話が来た。"}),
    ("n5-ni-iku", "映画を見に行きます。", conn("before", "V-masu-stem", "V-dict"), {"映画を見るに行きます。"}),
    ("n1-karou", "弱かろうが強かろうが関係ない。", conn("before", "I-adj-stem", "I-adj"), {"弱いかろうが強かろうが関係ない。", "弱かろうが強いかろうが関係ない。"}),
    ("n2-mono-nara", "行けるものなら行きたい。", conn("before", "V-pot", "V-masu"), {"行きますものなら行きたい。"}),
    ("n5-shika-nai", "水しか飲まない。", conn("after", "V-nai", "V-dict V-ta"), {"水しか飲む。", "水しか飲んだ。"}),
    ("n3-sae-ba", "これさえ勉強すればいい。", conn("after", "V-ba", "V-dict"), {"これさえ勉強するいい。"}),
])
def test_connection(point, text, rule, expected):
    got = run(point, text, connection=rule)
    assert set(got) == expected
    assert set(got.values()) == {("connection", "connection", f"{point}:connection:0")}


def test_connection_only_from_the_listed_forms():
    assert run("n2-ageku", "さんざん迷うあげく、やめた。", connection=conn("before", "V-ta", "V-te")) == {}


def test_output_must_differ_and_not_equal_a_right_form():
    # 食べ is both the ます-stem and the ない-stem of an ichidan verb
    assert run("n5-nakute-mo-ii", "食べなくてもいい。", connection=conn("before", "V-nai-stem", "V-masu-stem")) == {}


def test_connection_must_keep_the_target():
    # [てで]ください needs the verb's て, so the point's own pattern no longer matches
    assert run("n5-te-kudasai", "見てください。", connection=conn("before", "V-te", "V-dict")) == {}


def test_target_must_survive_at_its_own_place():
    cand = dict(exempt=False, tail=3)
    assert not C.passes_guard(cand, {"text": "あいうえお", "spans": [[0, 1]]})
    assert C.passes_guard(cand, {"text": "あいうえお", "spans": [[1, 2]]})


def test_exemptions_skip_the_target_match():
    nothing = {"text": "あ", "spans": []}
    assert C.passes_guard(dict(exempt=True, tail=None), nothing)
    assert not C.passes_guard(dict(exempt=False, tail=None), nothing)


def test_exempt_flag_per_operation():
    tokens = C.tokenize(TAGGER, "水がほしいです")
    cfg = dict(register="polite", particle=[{"from": "が", "to": ["を"]}], lookalike=[{"swap": "ほしい", "with": "たい", "error": "lookalike"}],
               drop=[{"from": "ほしい", "to": "ほし"}])
    got = {c["op"]: c["exempt"] for c in C.candidates("p", cfg, "水がほしいです", tokens, [(2, 5), (5, 7)])}
    assert got == {"particle": False, "lookalike": True, "drop": True, "register": False}
    inside = C.candidates("p", {"particle": cfg["particle"]}, "水がほしいです", tokens, [(1, 5)])
    assert [c["exempt"] for c in inside] == [True]


def test_particle_right_before_the_target_only():
    rule = [{"from": "が", "to": ["を"]}]
    assert run("n4-mieru-kikoeru", "私が行くと海が見えた。", particle=rule) == {"私が行くと海を見えた。": ("particle", "particle", "n4-mieru-kikoeru:particle:0")}


def test_particle_on_the_frame_kana_only_beside_the_target():
    rule = [{"from": "を", "to": ["が"]}]
    assert run("n5-o-kudasai", "薬を振りなさい。", particle=rule) == {}
    assert set(run("n5-o-kudasai", "水をください。", particle=rule)) == {"水がください。"}


def test_particle_inside_the_target_is_exempt():
    # 去年を比べて no longer matches に比べ
    assert set(run("n3-ni-kurabete", "家に来た人は去年に比べて多い。", particle=[{"from": "に", "to": ["を"]}])) == {"家に来た人は去年を比べて多い。"}


def test_particle_before_a_verb_the_pattern_cuts_into():
    assert set(run("n4-kata", "漢字の書き方がわからない。", particle=[{"from": "の", "to": ["を"]}])) == {"漢字を書き方がわからない。"}


def test_lookalike_and_drop():
    got = run("n3-okage-de", "先生のおかげで合格した。", lookalike=[{"swap": "おかげで", "with": "せいで", "error": "meaning"}], drop=[{"from": "のおかげ", "to": "おかげ"}])
    assert got == {
        "先生のせいで合格した。": ("lookalike", "meaning", "n3-okage-de:lookalike:0"),
        "先生おかげで合格した。": ("drop", "connection", "n3-okage-de:drop:0"),
    }


def test_literal_rules_need_the_target_at_that_place():
    tokens = C.tokenize(TAGGER, "みんなのなの")
    assert list(C.literal("みんなのなの", tokens, [(4, 6)], "なの", "の")) == ["みんなのの"]


def test_register():
    assert set(run("n5-dictionary-form", "毎朝飲む。", register="casual")) == {"毎朝飲むです。"}
    assert set(run("n5-da", "学生じゃない。", register="casual")) == set()  # 学生じゃないです is fine
    assert set(run("n5-masu", "毎朝飲みます。", register="polite")) == {"毎朝飲みますだ。"}
    assert set(run("n5-masu", "飲みますか。", register="polite")) == set()
    assert set(run("n1-te-yamanai", "成功を願ってやまない。", register="formal")) == {"成功を願ってやまないぜ。"}
    assert set(run("n2-nomi", "みかんのみかたを見た。", register="formal")) == set()  # のみ is not the word here
    assert set(run("n1-te-yamanai", "成功を願ってやみません。", register="formal")) == set()


@pytest.mark.parametrize("point, text, cfg", [
    ("n2-sue-ni", "映画を見た週末は楽しかった。", dict(drop=[{"from": "末", "to": ""}])),
    ("n5-shika-nai", "しかし飲まない。", dict(connection=conn("after", "V-nai", "V-dict"))),
    ("n3-kai-dai", "外は暖かい。", dict(lookalike=[{"swap": "かい", "with": "だい", "error": "lookalike"}])),
    ("n3-kai-dai", "誰かいる。", dict(lookalike=[{"swap": "かい", "with": "だい", "error": "lookalike"}])),
    ("n5-kono-sono-ano", "きのこの料理です。", dict(lookalike=[{"swap": "この", "with": "これ", "error": "lookalike"}])),
    ("n5-te-form-irregular", "仕事が出来てうれしい。", dict(lookalike=[{"swap": "来て", "with": "来って", "error": "connection"}])),
])
def test_never_inside_a_longer_word(point, text, cfg):
    assert run(point, text, **cfg) == {}


def test_pick_is_seeded_and_takes_one_or_two_different_types():
    cands = [dict(text=f"{t}{i}", rule_id=f"p:{t}:{i}", error_type=t) for t in ("connection", "particle", "register") for i in range(3)]
    sizes = set()
    for n in range(50):
        got = C.pick(f"row{n}", cands)
        assert got == C.pick(f"row{n}", cands)
        assert len({c["error_type"] for c in got}) == len(got)
        sizes.add(len(got))
    assert sizes == {1, 2}
    assert C.pick("row", []) == []


def test_pick_prefers_non_connection():
    cands = [dict(text=f"{t}{i}", rule_id=f"p:{t}:{i}", error_type=t) for t in ("connection", "particle", "register") for i in range(3)]
    seen_types = set()
    second_types = set()
    for n in range(60):
        got = C.pick(f"row{n}", cands)
        assert got[0]["error_type"] != "connection"
        assert any(c["error_type"] != "connection" for c in got)
        if len(got) == 1:
            assert got[0]["error_type"] in ("particle", "register")
        else:
            second_types.add(got[1]["error_type"])
        seen_types.update(c["error_type"] for c in got)
    assert seen_types == {"connection", "particle", "register"}
    assert "connection" in second_types

    only_conn = [dict(text=f"c{i}", rule_id=f"p:connection:{i}", error_type="connection") for i in range(3)]
    got = C.pick("row0", only_conn)
    assert len(got) == 1 and got[0]["error_type"] == "connection"


def test_row_shape():
    row, = C.corrupt([{"id": "k-1", "text": "口論のあげく、けがをした。", "point_id": "n2-ageku"}], {"n2-ageku": {"connection": conn("before", "N-no", "N")}}, TAGGER)
    assert row == {"id": "k-1~connection:0", "text": "口論あげく、けがをした。", "point_id": "n2-ageku", "error_type": "connection", "op": "connection",
                   "rule_id": "n2-ageku:connection:0", "source_id": "k-1"}


def test_spans_count_code_points():
    m, = C.target_spans([{"point_id": "n5-dake", "text": "𠮷野さんだけ来た。"}])
    assert [m["text"][s:e] for s, e in m["spans"]] == ["だけ"]


def test_kana_keeps_particle_spelling():
    assert K.kana_copy(TAGGER, "私は学校へ本を返しに行きました。") == "わたしはがっこうへほんをかえしにいきました。"
    assert K.kana_copy(TAGGER, "今日はコーヒーを飲む。") == "きょうはこーひーをのむ。"
    assert K.kana_copy(TAGGER, "何をした？") == "なにをした？"
