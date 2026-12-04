"""Rule-based conjugator for verbs and adjectives (spec 7.4.1). Word class comes from UniDic."""
VERB_FORMS = [
    "V-dict", "V-masu-stem", "V-masu", "V-nai", "V-nai-stem", "V-ta", "V-te", "V-teiru",
    "V-vol", "V-pot", "V-ba", "V-tara", "V-pass", "V-caus",
]
I_FORMS = ["I-adj", "I-adj-ku", "I-adj-stem"]
NA_FORMS = ["Na-adj", "Na-adj-na", "Na-adj-da"]
NOUN_FORMS = ["N", "N-no", "N-da"]
FORMS = VERB_FORMS + I_FORMS + NA_FORMS + NOUN_FORMS

# dictionary ending -> its a, i, e, o row kana, then the te-form ending
GODAN = {
    "う": "わいえおって", "く": "かきけこいて", "ぐ": "がぎげごいで", "す": "さしせそして",
    "つ": "たちてとって", "ぬ": "なにねのんで", "ぶ": "ばびべぼんで", "む": "まみめもんで", "る": "らりれろって",
}
# honorific godan verbs whose ます-stem ends in い
HONORIFIC = ("下さる", "くださる", "いらっしゃる", "おっしゃる", "仰る", "なさる", "ござる")


def word_class(token):
    """Conjugation class of a fugashi token, or None if this module can't conjugate it."""
    f = token.feature
    ctype = f.cType or ""
    if f.pos1 in ("動詞", "助動詞", "接尾辞"):
        for prefix, cls in (("五段", "godan"), ("上一段", "ichidan"), ("下一段", "ichidan"), ("サ行変格", "suru"), ("カ行変格", "kuru")):
            if ctype.startswith(prefix):
                return cls
        if ctype in ("助動詞-レル", "助動詞-セル"):
            return "ichidan"
        if ctype == "文語サ行変格" and (f.orthBase or "") == "す":
            return "suru"  # すべく, すべき
        if ctype == "文語ラ行変格" and (f.orthBase or "") in ("あり", "有り", "在り"):
            return "godan"  # あるべき, あるまじき
    if f.pos1 == "形容詞" and ctype == "形容詞":
        return "i-adj"
    if f.pos1 == "形状詞" and f.pos2 == "一般" or f.pos1 == "名詞" and "形状詞可能" in (f.pos3 or ""):
        return "na-adj"
    return None


def dictionary_form(token):
    base = token.feature.orthBase
    return {"す": "する", "あり": "ある", "有り": "有る", "在り": "在る"}.get(base, base) if word_class(token) in ("suru", "godan") else base


def analyze(tagger, word):
    """(dictionary form, class) of a dictionary-form word, from its last token."""
    tokens = tagger(word)
    return word, word_class(tokens[-1])


def conjugate(word, cls, form):
    """`word` (dictionary form) in `form`; None if that form doesn't exist for its class."""
    if cls in ("n", "na-adj"):
        suffix = {"N": "", "N-no": "の", "N-da": "だ"} if cls == "n" else {"Na-adj": "", "Na-adj-na": "な", "Na-adj-da": "だ"}
        return word + suffix[form] if form in suffix else None
    if cls == "i-adj":
        if form not in I_FORMS or not word.endswith("い"):
            return None
        stem = word[:-1]
        # いい has no stem of its own: it borrows よい's
        if form != "I-adj" and (word == "いい" or word.endswith(("かっこいい", "気持ちいい"))):
            stem = word[:-2] + "よ"
        return {"I-adj": word, "I-adj-ku": stem + "く", "I-adj-stem": stem}[form]
    if form not in VERB_FORMS:
        return None
    if form == "V-dict":
        return word
    p = _principal_parts(word, cls)
    if p is None:
        return None
    if form == "V-nai" and cls == "godan" and word == "ある":
        return "ない"
    if form == "V-ta":
        return p["te"][:-1] + {"て": "た", "で": "だ"}[p["te"][-1]]
    if form == "V-tara":
        return conjugate(word, cls, "V-ta") + "ら"
    return {
        "V-masu-stem": p["i"], "V-masu": p["i"] + "ます", "V-nai": p["a"] + "ない", "V-nai-stem": p["a"],
        "V-te": p["te"], "V-teiru": p["te"] + "いる", "V-vol": p["vol"], "V-pot": p["pot"], "V-ba": p["ba"],
        "V-pass": p["pass"], "V-caus": p["caus"],
    }[form]


def _principal_parts(word, cls):
    s = word[:-1]
    if cls == "ichidan" and word.endswith("る"):
        return dict(a=s, i=s, te=s + "て", vol=s + "よう", pot=s + "られる", ba=s + "れば", **{"pass": s + "られる"}, caus=s + "させる")
    if cls == "godan" and word[-1] in GODAN:
        g = GODAN[word[-1]]
        a, i, e, o, te = s + g[0], s + g[1], s + g[2], s + g[3], s + g[4:]
        if word in ("行く", "いく", "ゆく") or word.endswith(("ていく", "て行く")):
            te = s + "って"
        if word.endswith(HONORIFIC):
            i = s + "い"
        return dict(a=a, i=i, te=te, vol=o + "う", pot=e + "る", ba=e + "ば", **{"pass": a + "れる"}, caus=a + "せる")
    if cls == "suru" and word.endswith("する"):
        s = word[:-2]
        return dict(a=s + "し", i=s + "し", te=s + "して", vol=s + "しよう", pot=s + "できる", ba=s + "すれば", **{"pass": s + "される"}, caus=s + "させる")
    if cls == "kuru":
        if word.endswith("来る"):
            return dict(a=s, i=s, te=s + "て", vol=s + "よう", pot=s + "られる", ba=s + "れば", **{"pass": s + "られる"}, caus=s + "させる")
        if word.endswith("くる"):
            s = word[:-2]
            return dict(a=s + "こ", i=s + "き", te=s + "きて", vol=s + "こよう", pot=s + "こられる", ba=s + "くれば", **{"pass": s + "こられる"}, caus=s + "こさせる")
    return None
