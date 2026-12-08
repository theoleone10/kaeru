"""D4: wrong sentences made by rule from correct ones -> data/corruptions.jsonl (spec 7.4).

Usage: python scripts/04_corrupt.py [--pilot] [--input FILE] [--output FILE]
"""
import argparse
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

import fugashi

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
from conjugate import conjugate, dictionary_form, word_class  # noqa: E402
from pipeline import REPO, ROOT, read_json, read_jsonl, rng, write_jsonl  # noqa: E402

VERBS = ("godan", "ichidan", "suru", "kuru")
FRAME_KANA = ("の", "な", "が", "を")
SENTENCE_END = re.compile(r"[。！？!?」』]*")


def target_spans(rows):
    """The app's target matches for each {point_id, text}, from TypeScript (see target_spans.ts)."""
    if not rows:
        return []
    data = "".join(json.dumps({"point_id": r["point_id"], "text": r["text"]}) + "\n" for r in rows)
    done = subprocess.run(
        ["node", str(ROOT / "node_modules/tsx/dist/cli.mjs"), str(ROOT / "scripts/target_spans.ts")],
        input=data.encode(), stdout=subprocess.PIPE, check=True, cwd=ROOT,
    )
    out = [json.loads(line) for line in done.stdout.decode().split("\n") if line]
    if len(out) != len(rows):
        raise RuntimeError(f"target_spans.ts answered {len(out)} of {len(rows)} rows")
    return out


class Tok:
    def __init__(self, token, start):
        self.t, self.s, self.e = token, start, start + len(token.surface)
        self.surface = token.surface
        f = token.feature
        self.pos1, self.pos2 = f.pos1, f.pos2
        self.ctype, self.cform, self.lemma = f.cType or "", f.cForm or "", f.lemma
        self.cls = word_class(token)
        self.base = dictionary_form(token)

    @property
    def verb(self):
        return self.cls in VERBS and self.pos1 in ("動詞", "助動詞") and self.lemma not in ("てる", "ちゃう")

    @property
    def noun(self):
        return self.pos1 in ("名詞", "代名詞") and self.pos2 != "助動詞語幹" or self.pos1 == "接尾辞" and self.pos2 == "名詞的"

    @property
    def inflects(self):
        return self.pos1 in ("動詞", "助動詞", "形容詞") or self.pos1 == "接尾辞" and self.pos2 in ("動詞的", "形容詞的")

    @property
    def ends_clause(self):
        return self.cform.startswith(("終止形", "連体形"))


def tokenize(tagger, text):
    out, pos = [], 0
    for t in tagger(text):
        start = text.index(t.surface, pos)
        out.append(Tok(t, start))
        pos = out[-1].e
    return out


def token_at(tokens, i):
    return next((t for t in tokens if t.s <= i < t.e), None)


def signature(tokens, span):
    """How a target match sits on word boundaries: (starts inside a word?, its part of speech), (ends inside a word?)."""
    first, last = token_at(tokens, span[0]), token_at(tokens, span[1] - 1)
    if first is None or last is None:
        return None
    return (first.s < span[0], first.pos1, first.pos2 if first.pos1 == "助詞" else ""), last.e > span[1]


def learn_signatures(tagger, points):
    """Per point, the word-boundary signatures of the target in kaeru's own examples (the cloze answer is always the real target)."""
    examples = []
    for level in ("n5", "n4", "n3", "n2", "n1"):
        for p in read_json(REPO / f"content/{level}.json")["points"]:
            if p["id"] in points:
                examples += [{"point_id": p["id"], "text": e["japanese"], "cloze": e["cloze_target"]} for e in p["examples"]]
    known = defaultdict(lambda: (set(), set()))
    for ex, m in zip(examples, target_spans(examples)):
        at = m["text"].find(ex["cloze"])
        if at < 0:
            continue
        tokens = tokenize(tagger, m["text"])
        for s, e in m["spans"]:
            sig = signature(tokens, (s, e)) if s < at + len(ex["cloze"]) and e > at else None
            if sig:
                known[ex["point_id"]][0].add(sig[0])
                known[ex["point_id"]][1].add(sig[1])
    return known


def is_real_target(tokens, span, known):
    """False for a match inside a longer word (週末 for 末, しかし for しか)."""
    sig = signature(tokens, span)
    if sig is None:
        return False
    starts, ends = known
    return sig[0] in starts and (not sig[1] or True in ends)


def forms_before(tokens, b):
    """Forms of the word that ends at `b`: [(form, start, dictionary form, class)]."""
    i = next((k for k, t in enumerate(tokens) if t.e == b), None)
    if i is None:
        return []
    t = tokens[i]
    prev = tokens[i - 1] if i > 0 else None
    after_te = lambda k: k > 1 and tokens[k - 1].pos2 == "接続助詞" and tokens[k - 1].surface in ("て", "で") and tokens[k - 2].verb
    is_da = t.ctype == "助動詞-ダ"
    if prev:
        if t.ctype == "助動詞-タ" and t.ends_clause and prev.verb:
            return [("V-ta", prev.s, prev.base, prev.cls)]
        if t.pos2 == "接続助詞" and t.surface in ("て", "で") and prev.verb:
            return [("V-te", prev.s, prev.base, prev.cls)]
        if t.ctype == "助動詞-ナイ" and t.surface == "ない" and prev.verb:
            return [("V-nai", prev.s, prev.base, prev.cls)]
        if is_da and t.surface == "な" and prev.cls == "na-adj":
            return [("Na-adj-na", prev.s, prev.surface, "na-adj")]
        if is_da and t.surface == "だ":
            return [("Na-adj-da", prev.s, prev.surface, "na-adj")] * (prev.cls == "na-adj") + [("N-da", prev.s, prev.surface, "n")] * prev.noun
        if t.surface == "の" and t.pos2 == "格助詞" and prev.noun:
            return [("N-no", prev.s, prev.surface, "n")]
    if t.verb:
        if t.lemma == "居る" and after_te(i):
            main = tokens[i - 2]
            return [("V-teiru", main.s, main.base, main.cls)] if t.ends_clause else []
        if t.ends_clause:
            return [("V-dict", t.s, t.base, t.cls)] + [("V-pot", t.s, *base) for base in potential_base(t)]
        stem = [f for f, c in (("V-masu-stem", "連用形-一般"), ("V-nai-stem", "未然形")) if t.cform.startswith(c)]
        if stem and t.cls == "ichidan":
            stem = ["V-masu-stem", "V-nai-stem"]  # same spelling
        if t.cform.startswith("意志推量形"):
            stem = ["V-vol"]
        return [(f, t.s, t.base, t.cls) for f in stem]
    if t.cls == "i-adj":
        form = "I-adj" if t.ends_clause and t.surface.endswith("い") else "I-adj-stem" if t.cform.startswith("語幹") else None
        return [(form, t.s, t.base, "i-adj")] if form else []
    return [("Na-adj", t.s, t.surface, "na-adj")] * (t.cls == "na-adj") + [("N", t.s, t.surface, "n")] * t.noun


def potential_base(t):
    """[(dictionary form, class)] to conjugate from when the token is a potential: 話す for 話せる, the token itself for できる/られる."""
    if t.surface == "できる" or t.ctype == "助動詞-レル":
        return [(t.base, t.cls)]
    if t.cls == "ichidan" and conjugate(t.lemma, "godan", "V-pot") == t.surface:
        return [(t.lemma, "godan")]
    return []


def forms_after(tokens, a):
    """The predicate that starts at `a`: [(form, start, end, dictionary form, class)]."""
    i = next((k for k, t in enumerate(tokens) if t.s == a), None)
    if i is None:
        return []
    if i + 1 < len(tokens) and tokens[i].noun and tokens[i + 1].cls == "suru":
        i += 1  # 勉強 + する
    if i + 1 >= len(tokens) or not tokens[i].verb:
        return []
    t, nxt = tokens[i], tokens[i + 1]
    if nxt.ctype == "助動詞-ナイ" and nxt.surface == "ない":
        return [("V-nai", t.s, nxt.e, t.base, t.cls)]
    if nxt.surface == "ば" and t.cform.startswith("仮定形"):
        return [("V-ba", t.s, nxt.e, t.base, t.cls)]
    return []


def wrong_forms(rule, form, word, cls):
    if form not in rule["from"]:
        return []
    right = {conjugate(word, cls, f) for f in rule["from"]}
    return [w for w in (conjugate(word, cls, f) for f in rule["to"]) if w and w not in right]


def connection(text, tokens, spans, rule):
    for s, e in spans:
        if rule["slot"] == "before":
            first = token_at(tokens, s)
            if first.s < s and first.cls == "i-adj":
                b, before = s, [("I-adj-stem", first.s, first.base, "i-adj")] * (text[first.s:s] == conjugate(first.base, "i-adj", "I-adj-stem"))
            else:
                b = s if first.s == s else first.e  # the target pattern may start with the verb's last kana
                before = forms_before(tokens, b)
            for form, start, word, cls in before:
                for w in wrong_forms(rule, form, word, cls):
                    yield text[:start] + w + text[b:], len(text) - e
        else:
            for form, start, end, word, cls in forms_after(tokens, e):
                for w in wrong_forms(rule, form, word, cls):
                    yield text[:start] + w + text[end:], None


def particle(text, tokens, spans, rule):
    """Yields (text, inside the target?)."""
    for s, e in spans:
        first = token_at(tokens, s).s
        for t in tokens:
            inside = s <= t.s and t.e <= e
            if t.surface == rule["from"] and t.pos1 == "助詞" and (inside or t.e == first):
                for w in rule["to"]:
                    yield text[:t.s] + w + text[t.e:], inside


def literal(text, tokens, spans, old, new):
    """Replace `old` where it overlaps a real target match and doesn't cut into a longer word."""
    i = text.find(old)
    while i >= 0:
        j = i + len(old)
        first, last = token_at(tokens, i), token_at(tokens, j - 1)
        cut_start = first is None or first.s < i and (not first.inflects or not "ぁ" <= old[0] <= "ん")
        cut_end = last is None or last.e > j and not last.inflects
        if not cut_start and not cut_end and any(i < e and s < j for s, e in spans):
            yield text[:i] + new + text[j:]
        i = text.find(old, i + 1)


def register(text, tokens, spans, strict):
    if not spans:
        return
    if strict == "formal":
        body = text.rstrip("。！")
        last = token_at(tokens, len(body) - 1)
        polite = any(t.ctype in ("助動詞-デス", "助動詞-マス") for t in tokens[-5:])
        # a casual ぜ on a plain ending; です/ます + ぜ is real slang
        if last and last.e == len(body) and last.inflects and last.cform.startswith("終止形") and not polite:
            yield body + "ぜ" + text[len(body):]
        return
    for s, e in spans:
        e = s + len(text[s:e].rstrip("。、？！?!"))  # some patterns include the punctuation
        last = token_at(tokens, e - 1)
        if e == s or not SENTENCE_END.fullmatch(text[e:]):
            continue
        if strict == "polite":
            yield text[:e] + "だ" + text[e:]
        # 〜ないです, 〜たです, 高いです are accepted speech
        elif last.ctype not in ("助動詞-タ", "助動詞-ナイ") and last.pos1 != "形容詞":
            yield text[:e] + "です" + text[e:]


def candidates(point_id, cfg, text, tokens, spans, core=False):
    """Every corruption the point's rules allow, before the target-match guard: dicts with text, rule_id, error_type, op, exempt, tail."""
    if core:  # 見に, 食べに -> に: the part every target form shares, so the word before it is the verb
        anchors = [(e - 1, e) for _, e in spans]
    else:
        # shortcut: beside longer forms, a one-kana の/な/が/を is the frame around the target, not the target itself; drop when points.json names heads
        anchors = [x for x in spans if text[x[0]:x[1]] not in FRAME_KANA]

    def make(op, i, error, new, exempt=False, tail=None):
        return dict(text=new, rule_id=f"{point_id}:{op}:{i}", error_type=error, op=op, exempt=exempt, tail=tail)

    for i, rule in enumerate(cfg.get("connection", [])):
        yield from (make("connection", i, "connection", t, tail=tail) for t, tail in connection(text, tokens, anchors, rule))
    for i, rule in enumerate(cfg.get("particle", [])):
        yield from (make("particle", i, "particle", t, exempt=inside) for t, inside in particle(text, tokens, anchors, rule))
    if cfg.get("register"):
        yield from (make("register", 0, "register", t) for t in register(text, tokens, spans, cfg["register"]))
    for i, rule in enumerate(cfg.get("lookalike", [])):
        yield from (make("lookalike", i, rule["error"], t, exempt=True) for t in literal(text, tokens, spans, rule["swap"], rule["with"]))
    for i, rule in enumerate(cfg.get("drop", [])):
        yield from (make("drop", i, "connection", t, exempt=True) for t in literal(text, tokens, spans, rule["from"], rule["to"]))


def passes_guard(cand, match):
    """`match` is the app's target match on the corrupted text."""
    if cand["exempt"]:
        return True
    if cand["tail"] is None:
        return bool(match["spans"])
    # the target must survive at its own place (counted from the end), not just somewhere else in the sentence
    return any(len(match["text"]) - e == cand["tail"] for _, e in match["spans"])


def pick(row_id, cands):
    """1-2 corruptions of different error types, preferring non-connection first. Rules are drawn evenly."""
    r = rng(f"corrupt:{row_id}")
    by_type = defaultdict(lambda: defaultdict(list))
    for c in cands:
        by_type[c["error_type"]][c["rule_id"]].append(c)
    types = sorted(by_type)
    if not types:
        return []
    k = min(len(types), r.choice((1, 2)))
    non_conn = [t for t in types if t != "connection"]
    first = r.choice(non_conn) if non_conn else types[0]
    chosen = [first]
    if k == 2:
        chosen.append(r.choice([t for t in types if t != first]))
    return [r.choice(by_type[t][r.choice(sorted(by_type[t]))]) for t in chosen]


def strip_lookarounds(src):
    """に(?!ついて) -> に: lookarounds only narrow where a form matches, not what it is."""
    out, i = [], 0
    while i < len(src):
        if src.startswith(("(?=", "(?!", "(?<=", "(?<!"), i):
            depth = 0
            while i < len(src):
                if src[i] == "\\":
                    i += 2
                    continue
                depth += {"(": 1, ")": -1}.get(src[i], 0)
                i += 1
                if depth == 0:
                    break
        else:
            out.append(src[i])
            i += 1
    return "".join(out)


def corrupt(positives, config, tagger, stats=None):
    matches = target_spans(positives)
    known = learn_signatures(tagger, config)
    forms = read_json(REPO / "content/sentences/points.json")["points"]
    bare = {pid: [strip_lookarounds(f) for f in forms[pid]["target_forms"]] for pid in config}
    core = {pid: all(f[-1] == min(bare[pid], key=len) for f in bare[pid]) for pid in config}
    found = []
    for p, m in zip(positives, matches):
        tokens = tokenize(tagger, m["text"])
        spans = [x for x in m["spans"] if is_real_target(tokens, x, known[p["point_id"]])]
        unique = {}
        for c in candidates(p["point_id"], config[p["point_id"]], m["text"], tokens, spans, core[p["point_id"]]):
            if c["text"] != m["text"]:
                unique.setdefault(c["text"], c)
        found += [(p, c) for c in unique.values()]
    ok = defaultdict(list)
    for (p, c), m in zip(found, target_spans([{"point_id": p["point_id"], "text": c["text"]} for p, c in found])):
        good = passes_guard(c, m)
        if good:
            ok[p["id"]].append(c)
        if stats is not None:
            stats[c["rule_id"], good] += 1
    return [
        {"id": f"{p['id']}~{c['rule_id'].split(':', 1)[1]}", "text": c["text"], "point_id": p["point_id"], "error_type": c["error_type"],
         "op": c["op"], "rule_id": c["rule_id"], "source_id": p["id"]}
        for p in positives for c in pick(p["id"], ok[p["id"]])
    ]


def rule_ids(config):
    for pid, cfg in config.items():
        for op in ("connection", "particle", "lookalike", "drop"):
            for i in range(len(cfg.get(op, []))):
                yield f"{pid}:{op}:{i}"
        if cfg.get("register"):
            yield f"{pid}:register:0"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pilot", action="store_true", help="only the points in config/pilot.json")
    ap.add_argument("--input", default=ROOT / "data/positives.jsonl")
    ap.add_argument("--output", default=ROOT / "data/corruptions.jsonl")
    a = ap.parse_args()
    config = read_json(ROOT / "config/corruptions.json")["points"]
    if a.pilot:
        config = {pid: config[pid] for pid in read_json(ROOT / "config/pilot.json")["points"]}
    positives = [p for p in read_jsonl(a.input) if p["point_id"] in config]
    if len({p["id"] for p in positives}) != len(positives):
        raise SystemExit("positives have duplicate ids")
    stats = Counter()  # (rule_id, passed the guard?) -> how many outputs
    rows = corrupt(positives, config, fugashi.Tagger(), stats)
    write_jsonl(a.output, rows)
    fired = Counter(r["rule_id"] for r in rows)
    print(f"wrote {len(rows)} corruptions from {len(positives)} positives; by op {dict(Counter(r['op'] for r in rows))}; "
          f"by error type {dict(Counter(r['error_type'] for r in rows))}", file=sys.stderr)
    seen = {p["point_id"] for p in positives}
    never = [r for r in rule_ids(config) if not fired[r] and r.split(":")[0] in seen]
    print(f"{len(never)} rules never fired (usable but not drawn / dropped by the target-match guard):", file=sys.stderr)
    for r in never:
        print(f"  {r} {stats[r, True]} {stats[r, False]}", file=sys.stderr)


if __name__ == "__main__":
    main()
