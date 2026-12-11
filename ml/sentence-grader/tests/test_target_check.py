"""02b_target_check: a target match that starts inside another word is accidental. Needs node_modules (target spans come from the app's TypeScript)."""
import importlib.util
import sys
from pathlib import Path

import fugashi
import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
spec = importlib.util.spec_from_file_location("step02b", ROOT / "scripts/02b_target_check.py")
T = importlib.util.module_from_spec(spec)
spec.loader.exec_module(T)
TAGGER = fugashi.Tagger()


WHOLE = set(T.CONFIG.get("target_check", {}).get("whole_token_points", []))


def flagged(point_id, text):
    m = T.load_target_spans()([{"point_id": point_id, "text": text}])[0]
    return T.accidental(m["spans"], T.token_bounds(TAGGER, m["text"]), point_id in WHOLE)


@pytest.mark.parametrize("point_id,text", [
    ("n4-rashii", "素晴らしい天気です。"),
    ("n5-shika-nai", "昨日は悲しかった。"),
    ("n2-ge", "荷物を持ち上げた。"),
    ("n2-ge", "原因は口げんかだった。"),
    ("n2-ge", "このげろを取り除きなさい。"),
])
def test_match_inside_another_word_is_accidental(point_id, text):
    assert flagged(point_id, text)


@pytest.mark.parametrize("point_id,text", [
    ("n4-rashii", "明日は雨らしい。"),
    ("n5-shika-nai", "百円しかない。"),
    ("n2-ge", "彼は寂しげに笑った。"),
    ("n2-ge", "彼は自信ありげに答えた。"),
    ("n2-ge", "子どもたちは興味深げだった。"),
    ("n5-te-form", "朝ご飯を食べて、学校へ行きます。"),
])
def test_real_use_is_kept(point_id, text):
    assert not flagged(point_id, text)


def test_no_spans_is_not_accidental():
    assert not T.accidental([], [(0, 3)])
