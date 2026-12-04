"""Conjugator vs tests/fixtures/conjugation.tsv (200 words x all forms).

The expected values don't come from src/conjugate.py: regular verbs were generated with the third-party package
japanese-verb-conjugator-v2 1.0.1 (its 出来る for する's potential respelled できる); くる, ある, いらっしゃる, できる
and every adjective were written by hand. Columns: the form lists in FORM_COLUMNS, by row length.
"""
import sys
from pathlib import Path

import fugashi
import pytest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "src"))
from conjugate import analyze, conjugate  # noqa: E402

VERB = "V-dict V-masu-stem V-masu V-nai V-nai-stem V-ta V-te V-teiru V-vol V-pot V-ba V-tara V-pass V-caus".split()
ROWS = [line.split("\t") for line in (HERE / "fixtures/conjugation.tsv").read_text(encoding="utf-8").splitlines()]
TAGGER = fugashi.Tagger()


def columns(row):
    if len(row) == 14:
        return VERB
    return ["I-adj", "I-adj-ku", "I-adj-stem"] if row[0].endswith("い") and row[1].endswith("く") else ["Na-adj", "Na-adj-na", "Na-adj-da"]


def test_table_is_complete():
    assert len({r[0] for r in ROWS}) == len(ROWS) == 200
    assert {len(r) for r in ROWS} == {14, 3}


@pytest.mark.parametrize("row", ROWS, ids=lambda r: r[0])
def test_all_forms(row):
    word, cls = analyze(TAGGER, row[0])
    assert {f: conjugate(word, cls, f) for f in columns(row)} == dict(zip(columns(row), row))


def test_unknown_form_or_class_is_none():
    assert conjugate("静か", "na-adj", "V-te") is None
    assert conjugate("食べる", None, "V-te") is None
