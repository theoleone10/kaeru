"""Shared helpers for generating synthetic junk negatives (04b_junk.py and 04c_junk_eval.py)."""
import hashlib
import json
import re
import subprocess
from pathlib import Path

from conjugate import dictionary_form
from pipeline import REPO, ROOT, SEED, read_json, read_jsonl

TRAIN_TYPES = ("bare", "kana_pad", "shuffle", "salad", "truncate")
EVAL_ONLY_TYPES = ("repeat", "lesson_kana")
EVAL_TYPES = TRAIN_TYPES + EVAL_ONLY_TYPES

CASE_PARTICLES = ("が", "を", "に", "で", "と", "は")
PREDICATE_POS1 = ("動詞", "形容詞", "助動詞", "形状詞")
FRAME_KANA = ("の", "な", "が", "を")

HIRAGANA = (
    "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほ"
    "まみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ"
)
KATAKANA = (
    "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホ"
    "マミムメモヤユヨラリルレロワヲンガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポ"
)
KANA_RUN = re.compile(r"[ぁ-んァ-ヶー]+")


def level_of(point_id: str) -> str:
    return point_id.split("-")[0].upper()


def hash_key(key: str, seed: int = SEED) -> str:
    """Matches src/lib.ts hashKey exactly."""
    return hashlib.sha1(f"{seed}:{key}".encode("utf-8")).hexdigest()


def group_key(row: dict) -> str:
    """Matches src/lib.ts groupKey exactly."""
    return (row.get("source_id") or row["id"]).split("#")[0]


def split_groups(rows: list[dict], val_fraction: float, seed: int = SEED) -> set[int]:
    """Exact port of src/lib.ts splitGroups: 90/10 by whole groups, stratified by level.

    Returns the set of row indexes that land in validation.
    """
    by_level: dict[str, dict[str, list[int]]] = {}
    for idx, r in enumerate(rows):
        lv = r.get("level") or level_of(r["point_id"])
        k = group_key(r)
        by_level.setdefault(lv, {}).setdefault(k, []).append(idx)
    val: set[int] = set()
    for groups in by_level.values():
        total = sum(len(g) for g in groups.values())
        n = 0
        for k in sorted(groups.keys(), key=lambda x: hash_key(f"split:{x}", seed)):
            if n >= total * val_fraction:
                break
            val.update(groups[k])
            n += len(groups[k])
    return val


def target_spans(rows: list[dict]) -> list[dict]:
    """The app's target matches for each {point_id, text}, from TypeScript (see target_spans.ts)."""
    if not rows:
        return []
    data = "".join(json.dumps({"point_id": r["point_id"], "text": r["text"]}, ensure_ascii=False) + "\n" for r in rows)
    done = subprocess.run(
        ["node", str(ROOT / "node_modules/tsx/dist/cli.mjs"), str(ROOT / "scripts/target_spans.ts")],
        input=data.encode("utf-8"),
        stdout=subprocess.PIPE,
        check=True,
        cwd=ROOT,
    )
    out = [json.loads(line) for line in done.stdout.decode("utf-8").split("\n") if line]
    if len(out) != len(rows):
        raise RuntimeError(f"target_spans.ts answered {len(out)} of {len(rows)} rows")
    return out


class Tok:
    def __init__(self, token, start: int):
        self.s = start
        self.e = start + len(token.surface)
        self.surface = token.surface
        f = token.feature
        self.pos1 = f.pos1
        self.pos2 = f.pos2


def tokenize(tagger, text: str) -> list[Tok]:
    out, pos = [], 0
    for t in tagger(text):
        start = text.index(t.surface, pos)
        tok = Tok(t, start)
        out.append(tok)
        pos = tok.e
    return out


def pick_span(text: str, spans: list[list[int]], r) -> tuple[int, int] | None:
    if not spans:
        return None
    non_frame = [sp for sp in spans if text[sp[0]:sp[1]] not in FRAME_KANA]
    pool = non_frame if non_frame else spans
    s, e = r.choice(pool)
    return (s, e) if s < e else None


def extract_content_words(tagger, text: str) -> list[str]:
    """Nouns and verbs from a sentence, used as raw material for word salad."""
    words = []
    for t in tagger(text):
        f = t.feature
        if f.pos1 == "名詞" and f.pos2 in ("普通名詞", "固有名詞"):
            if t.surface:
                words.append(t.surface)
        elif f.pos1 == "動詞" and f.pos2 == "一般":
            base = dictionary_form(t) or t.surface
            if base and base != "*":
                words.append(base)
    return words


def build_donor_pool(positives: list[dict], tagger, seed: int = SEED, max_donors: int = 4000) -> list[tuple[str, list[str]]]:
    """Deterministic pool of (positive_id, content_words) from positives."""
    ordered = sorted(positives, key=lambda p: hash_key(f"junk-donor:{p['id']}", seed))[:max_donors]
    pool = []
    for p in ordered:
        words = extract_content_words(tagger, p["text"])
        if words:
            pool.append((p["id"], words))
    return pool


def load_title_kana(cards_path: Path | str | None = None) -> list[tuple[str, str]]:
    """Return [(point_id, kana_string)] extracted from point titles in cards.jsonl or content/n*.json."""
    items: list[tuple[str, str]] = []
    if cards_path is not None:
        p = Path(cards_path)
        for c in read_jsonl(p):
            for run in KANA_RUN.findall(c.get("title", "")):
                items.append((c["point_id"], run))
        return items
    default_cards = ROOT / "data/cards.jsonl"
    if default_cards.exists():
        for c in read_jsonl(default_cards):
            for run in KANA_RUN.findall(c.get("title", "")):
                items.append((c["point_id"], run))
        return items
    for lv in ("n5", "n4", "n3", "n2", "n1"):
        for pt in read_json(REPO / f"content/{lv}.json")["points"]:
            for run in KANA_RUN.findall(pt.get("title", "")):
                items.append((pt["id"], run))
    return items


def _maybe_period(text: str, r) -> str:
    if r.random() < 0.5 and not text.endswith("。"):
        return text + "。"
    return text


def make_bare(span_text: str, r) -> str | None:
    if not span_text:
        return None
    return _maybe_period(span_text, r)


def make_kana_pad(span_text: str, r) -> str | None:
    if not span_text:
        return None
    alphabet = r.choice((HIRAGANA, KATAKANA))
    side = r.choice(("before", "after", "both"))
    before = "".join(r.choices(alphabet, k=r.randint(2, 8))) if side in ("before", "both") else ""
    after = "".join(r.choices(alphabet, k=r.randint(2, 8))) if side in ("after", "both") else ""
    return _maybe_period(before + span_text + after, r)


def make_shuffle(text: str, tokens: list[Tok], span: tuple[int, int], r) -> str | None:
    s, e = span
    units: list[str] = []
    pos = 0
    for t in tokens:
        if t.e <= s:
            if t.s > pos:
                units.append(text[pos:t.s])
            units.append(t.surface)
            pos = t.e
        elif t.s < s:
            if t.s > pos:
                units.append(text[pos:t.s])
            units.append(text[t.s:s])
            pos = s
            break
        else:
            break
    if pos < s:
        units.append(text[pos:s])
    units.append(text[s:e])
    pos = e
    for t in tokens:
        if t.e <= e:
            continue
        if t.s < e:
            units.append(text[e:t.e])
            pos = t.e
        else:
            if t.s > pos:
                units.append(text[pos:t.s])
            units.append(t.surface)
            pos = t.e
    if pos < len(text):
        units.append(text[pos:])
    units = [u for u in units if u]
    if len(units) < 2 or len(set(units)) < 2:
        return None
    for _ in range(8):
        shuffled = list(units)
        r.shuffle(shuffled)
        cand = "".join(shuffled)
        if cand != text:
            return cand
    return None


def make_salad(span_text: str, parent_id: str, donor_pool: list[tuple[str, list[str]]], r) -> str | None:
    if not span_text or not donor_pool:
        return None
    other = [entry for entry in donor_pool if entry[0] != parent_id]
    if not other:
        return None
    k = r.randint(2, 4)
    chosen_donors = r.sample(other, k) if len(other) >= k else r.choices(other, k=k)
    words = [r.choice(ws) for _, ws in chosen_donors]
    insert_at = r.randint(0, len(words))
    parts = words[:insert_at] + [span_text] + words[insert_at:]
    return _maybe_period("".join(parts), r)


def make_truncate(text: str, tokens: list[Tok], span: tuple[int, int], r) -> str | None:
    _, e = span
    cuts: list[int] = []
    for i, t in enumerate(tokens):
        if t.s < e:
            continue
        if t.pos1 == "助詞" and t.surface in CASE_PARTICLES:
            if any(nxt.pos1 in PREDICATE_POS1 for nxt in tokens[i + 1:]):
                cuts.append(t.e)
    if not cuts:
        return None
    return text[:r.choice(cuts)]


def make_repeat(span_text: str, r) -> str | None:
    if not span_text:
        return None
    times = r.choice((2, 3))
    return _maybe_period(span_text * times, r)


def make_lesson_kana(span_text: str, point_id: str, title_kana: list[tuple[str, str]], r) -> str | None:
    if not span_text or not title_kana:
        return None
    other = [(pid, k) for pid, k in title_kana if pid != point_id and k != span_text]
    if not other:
        return None
    long_other = [item for item in other if len(item[1]) >= 2]
    _, kana = r.choice(long_other if long_other else other)
    combined = r.choice((kana + span_text, span_text + kana))
    return _maybe_period(combined, r)


def make_junk_text(
    jtype: str,
    text: str,
    tokens: list[Tok],
    span: tuple[int, int],
    parent_id: str,
    point_id: str,
    donor_pool: list[tuple[str, list[str]]],
    title_kana: list[tuple[str, str]],
    r,
) -> str | None:
    span_text = text[span[0]:span[1]]
    if jtype == "bare":
        return make_bare(span_text, r)
    if jtype == "kana_pad":
        return make_kana_pad(span_text, r)
    if jtype == "shuffle":
        return make_shuffle(text, tokens, span, r)
    if jtype == "salad":
        return make_salad(span_text, parent_id, donor_pool, r)
    if jtype == "truncate":
        return make_truncate(text, tokens, span, r)
    if jtype == "repeat":
        return make_repeat(span_text, r)
    if jtype == "lesson_kana":
        return make_lesson_kana(span_text, point_id, title_kana, r)
    raise ValueError(f"unknown junk_type: {jtype}")


def make_row(parent: dict, text: str, junk_type: str, seed: int) -> dict:
    h = hashlib.sha1(f"{seed}:{parent['point_id']}:{parent['id']}:{junk_type}:{text}".encode("utf-8")).hexdigest()[:8]
    return {
        "id": f"junk-{junk_type}-{h}",
        "text": text,
        "point_id": parent["point_id"],
        "level": level_of(parent["point_id"]),
        "label": "incorrect",
        "error_type": "ungrammatical",
        "source": "junk",
        "source_id": parent["id"],
        "junk_type": junk_type,
    }
