"""Build golden tokenizer test fixture (spec 4 & 11) with a trimmed vocab for Jest.

Usage:
    python ml/sentence-grader/scripts/15_tokenizer_golden.py
"""
import json
import random
import re
import sys
from pathlib import Path
from transformers import AutoTokenizer

ML_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ML_ROOT))
from src.grader import MAX_LEN, input_text, read_jsonl  # noqa: E402

HANDOFF_DIR = REPO_ROOT / "ml" / "sentence-grader" / "out" / "r2-130m" / "handoff"
DATA_DIR = REPO_ROOT / "ml" / "sentence-grader" / "data"
OUT_PATH = REPO_ROOT / "tests" / "fixtures" / "sentence" / "tokenizer-golden.json"
TOTAL_CASES = 2000


def build_edge_cases(sep: str) -> list[str]:
    return [
        # Empty string and empty sentence
        "",
        f"[N5] です：to be (is / am / are), polite{sep}",
        # ASCII spaces: single, multiple, leading/trailing
        " ",
        "   ",
        "a   b    c",
        " 今日はいい天気です ",
        # Full-width spaces (U+3000) and mixed whitespace
        f"[N5] は (topic)：topic marker: \"as for X…\"{sep}私\u3000は\u3000学生\u3000です。",
        "\u3000\u3000",
        f"[N5] です：to be{sep}学生\tです。\n明日も 休みです。",
        # Romaji and mixed romaji/Japanese/ASCII punctuation
        f"[N5] です：to be (is / am / are), polite{sep}Watashi wa gakusei desu.",
        f"[N4] てしまう：to do completely / accidentally{sep}Zenbu tabete shimatta! (oops)",
        # Emoji (including ZWJ sequence and flags)
        f"[N5] です：to be{sep}カエル🐸です！🎉✨",
        "🐸👨‍👩‍👧‍👦🇯🇵🔥",
        # Rare CJK Extension B characters (U+20BB7 etc.) forcing byte fallback
        f"[N5] です：to be{sep}\U00020bb7野家で牛丼を食べます。",
        f"[N1] べからず：must not{sep}\U00020bb7\U0002000b\U00020b9f\U0002a6d6を忘れるべからず。",
        # Interleaved non-BMP (surrogate-pair in UTF-16) and BMP characters
        "\U00020bb7あ\U00020bb7い\U00020bb7う\U00020bb7え\U00020bb7お",
        "🐸は🐸です🐸。",
        # Very long inputs exceeding 192 tokens (right truncation)
        f"[N2] ばかりに：just because… (bad result){sep}" + "雨が降ったばかりに電車が遅れて大事な会議に間に合わなかった。" * 15,
        f"[N5] です：to be{sep}" + "This is a very long English and romaji sentence to test right truncation at 192 tokens. " * 15,
        # Byte fallback crossing the 192-token truncation boundary
        f"[N5] です：to be{sep}" + "\U00020bb7" * 60,
        # Literal <sep> and other added tokens inside the sentence
        f"[N5] です：to be{sep}これは{sep}テストです。",
        f"{sep}{sep}{sep}",
        f"[N5] です：to be{sep}<|user|>こんにちは<|assistant|>元気です。",
        f"[N5] です：to be{sep}<|system|>test<|code|>x=1<|file|>a.ts<|prefix|><|suffix|><|middle|>",
        f"[N5] です：to be{sep}<s>hello</s><pad><unk><mask><cls>",
        # Added tokens adjacent to spaces
        f" {sep} <|user|> ",
        # Literal byte-token text
        f"[N5] です：to be{sep}<0x41><0xE3><0x81><0x82>",
        # Half-width katakana, full-width ASCII, NFD decomposed kana
        f"[N5] です：to be{sep}ｱｲｳｴｵ\u3000ＡＢＣ１２３！？〜ー・",
        f"[N5] か (question)：question marker{sep}か\u3099くせい\u3000て\u3099すか。",
        # Rare scripts, single chars, and repeated chars (tie-breaking)
        f"[N5] です：to be{sep}Привет مرحبا สวัสดี 한국어 ∑∫√∞",
        "あ",
        "\U00020bb7",
        "ああああああああああ",
        "wwwwwwwwwwwwwwww",
        f"[N3] ことにする：decide to{sep}「毎日、\"日本語\"を勉強する」ことにした…！",
    ]


def main() -> None:
    tok = AutoTokenizer.from_pretrained(str(HANDOFF_DIR))
    sep = tok.sep_token
    assert sep == "<sep>", f"unexpected sep_token: {sep!r}"

    cards = {c["point_id"]: c for c in read_jsonl(DATA_DIR / "cards.jsonl")}
    val = read_jsonl(DATA_DIR / "val.jsonl")

    edge_cases = build_edge_cases(sep)
    n_val = TOTAL_CASES - len(edge_cases)
    assert n_val > 0 and len(val) >= n_val, f"need {n_val} val rows, found {len(val)}"

    rng = random.Random(0)
    sampled_val = rng.sample(val, n_val)
    texts = [input_text(cards[row["point_id"]], row["text"], sep) for row in sampled_val] + edge_cases
    assert len(texts) == TOTAL_CASES

    raw_tok = json.loads((HANDOFF_DIR / "tokenizer.json").read_text(encoding="utf-8"))
    vocab: list[list] = raw_tok["model"]["vocab"]
    min_score = min(score for _, score in vocab)
    unk_id = raw_tok["model"]["unk_id"]
    added_tokens = [[t["id"], t["content"]] for t in raw_tok["added_tokens"]]
    bos_id = raw_tok["post_processor"]["special_tokens"]["<s>"]["ids"][0]
    eos_id = raw_tok["post_processor"]["special_tokens"]["</s>"]["ids"][0]
    pad_id = raw_tok["padding"]["pad_id"]

    assert (unk_id, bos_id, eos_id, pad_id, MAX_LEN) == (0, 1, 2, 3, 192)

    # Trim vocab: keep all substrings occurring in any Metaspace-transformed segment,
    # plus all added tokens and all 256 <0xXX> byte fallback pieces.
    vocab_map: dict[str, int] = {piece: idx for idx, (piece, _) in enumerate(vocab)}
    max_len_by_first: dict[str, int] = {}
    for piece, _ in vocab:
        if piece:
            ch = piece[0]
            if len(piece) > max_len_by_first.get(ch, 0):
                max_len_by_first[ch] = len(piece)

    added_contents = sorted([content for _, content in added_tokens if content], key=len, reverse=True)
    added_re = re.compile("|".join(re.escape(c) for c in added_contents)) if added_contents else None

    kept_ids: set[int] = set()
    for tok_id, _ in added_tokens:
        if 0 <= tok_id < len(vocab):
            kept_ids.add(tok_id)
    for b in range(256):
        byte_piece = f"<0x{b:02X}>"
        if byte_piece in vocab_map:
            kept_ids.add(vocab_map[byte_piece])

    seen_segments: set[str] = set()
    for text in texts:
        raw_segs = added_re.split(text) if added_re is not None else [text]
        for raw_seg in raw_segs:
            if not raw_seg:
                continue
            seg = raw_seg.replace(" ", "▁")
            if seg in seen_segments:
                continue
            seen_segments.add(seg)
            seg_len = len(seg)
            for i in range(seg_len):
                max_l = max_len_by_first.get(seg[i], 0)
                if max_l == 0:
                    continue
                limit = min(seg_len - i, max_l)
                for length in range(1, limit + 1):
                    idx = vocab_map.get(seg[i : i + length])
                    if idx is not None:
                        kept_ids.add(idx)

    pieces = [[idx, vocab[idx][0], vocab[idx][1]] for idx in sorted(kept_ids)]

    enc = tok(texts, padding="max_length", truncation=True, max_length=MAX_LEN)
    cases = []
    for text, ids, mask in zip(texts, enc["input_ids"], enc["attention_mask"]):
        n = sum(mask)
        assert len(ids) == MAX_LEN and len(mask) == MAX_LEN
        assert mask == [1] * n + [0] * (MAX_LEN - n), f"non-contiguous mask for {text!r}"
        assert ids[n:] == [pad_id] * (MAX_LEN - n), f"unexpected trailing pad ids for {text!r}"
        cases.append({"text": text, "ids": ids[:n], "mask": n})

    payload = {
        "spec": {
            "pieces": pieces,
            "minScore": min_score,
            "unkId": unk_id,
            "addedTokens": added_tokens,
            "bosId": bos_id,
            "eosId": eos_id,
            "padId": pad_id,
            "maxLen": MAX_LEN,
        },
        "cases": cases,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_bytes = OUT_PATH.stat().st_size
    print(
        f"wrote {OUT_PATH.relative_to(REPO_ROOT)}: "
        f"{len(cases)} cases, {len(pieces)}/{len(vocab)} pieces, "
        f"{size_bytes:,} bytes ({size_bytes / (1024 * 1024):.2f} MB)"
    )


if __name__ == "__main__":
    main()
