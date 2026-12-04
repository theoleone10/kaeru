"""D3: all-hiragana copies of a seeded 30% of positives -> data/kana.jsonl (spec 7.4)."""
import argparse
import re
import sys
from pathlib import Path

import fugashi

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
from pipeline import ROOT, read_jsonl, rng, write_jsonl  # noqa: E402

SHARE = 0.3
KANJI = re.compile(r"[㐀-䶿一-鿿々〆ヶ]")
# UniDic gives the formal reading; learners type the everyday one
EVERYDAY = {"私": "わたし", "明日": "あした", "昨日": "きのう", "日本": "にほん"}


def to_hiragana(text):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in text)


def kana_copy(tagger, text):
    """`text` in hiragana, or None if a kanji word has no known reading."""
    out, pos = "", 0
    tokens = tagger(text)
    for t, nxt in zip(tokens, [*(x.surface for x in tokens[1:]), ""]):
        start = text.index(t.surface, pos)
        out += text[pos:start]
        pos = start + len(t.surface)
        # words without kanji keep their spelling, so particles stay は/へ/を
        if not KANJI.search(t.surface):
            out += to_hiragana(t.surface)
        elif t.surface == "何" and nxt in ("が", "を", "も", "か", "に", "は"):
            out += "なに"
        elif t.surface in EVERYDAY:
            out += EVERYDAY[t.surface]
        elif t.feature.kana and t.feature.kana != "*":
            out += to_hiragana(t.feature.kana)  # `kana` is the spelling; `pron` would turn とう into トー
        else:
            return None
    return out + text[pos:]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default=ROOT / "data/positives.jsonl")
    ap.add_argument("--output", default=ROOT / "data/kana.jsonl")
    a = ap.parse_args()
    tagger = fugashi.Tagger()
    rows, skipped, same = [], 0, 0
    for p in read_jsonl(a.input):
        if rng(f"kana:{p['id']}").random() >= SHARE:
            continue
        text = kana_copy(tagger, p["text"])
        if text is None:
            skipped += 1
        elif text == p["text"]:
            same += 1
        else:
            rows.append({"id": f"{p['id']}~kana", "text": text, "point_id": p["point_id"], "source": p["source"], "source_id": p["id"]})
    write_jsonl(a.output, rows)
    print(f"wrote {len(rows)} kana copies ({skipped} skipped: unknown reading, {same} skipped: already kana)", file=sys.stderr)


if __name__ == "__main__":
    main()
