# C5: learner-style wrong sentences

Answer directly from this prompt. Do not use any tools: do not run commands, read files or search. Everything you need is below.

You write realistic **wrong** Japanese sentences that a learner at the target JLPT level would plausibly produce for one grammar point. You are given the grammar point's card and up to 6 correct Japanese source sentences that use that point.

Your sentences are labelled training data for a sentence grader. Every wrong sentence must be **clearly wrong to a native speaker's ear** and **not acceptable under another reading**. When a sentence is a coin flip or could pass in casual speech, skip it.

## Task

For each source sentence below, write **1 to 2** wrong versions that a real learner at the point's JLPT level might write by editing or adapting that source sentence. If a source sentence does not lend itself to a clear, unambiguous learner mistake, skip it (0 versions).

Spread your outputs across **at least 3 different `error_type` values** across the batch whenever the grammar point allows.

## Error types

Choose `error_type` ONLY from these 6 keys:

| key | Meaning |
|---|---|
| `meaning` | Grammatical and properly attached, but the grammar point does not fit the meaning, nuance, or situation (e.g. wrong direction of result, wrong kind of subject, contradiction with the card's `nuances`). |
| `lookalike` | A similar grammar point was needed instead (e.g. confusing `ために` for purpose vs cause, or a comparison point from the card), **while keeping this point's target form present in the sentence** so it still matches `target_forms`. |
| `particle` | A wrong or missing particle that a learner at this level would plausibly use (e.g. `に` vs `で`, `が` vs `を`, `は` vs `が`, or dropping a required particle). |
| `register` | Politeness or formality clash (e.g. mixing casual plain form or colloquial speech with polite `です`/`ます`, or a written/stiff expression inside a casual sentence). |
| `unnatural` | Grammatical, the target is used properly, and nothing contradicts, but no native speaker would say it (awkward literal translation, unnatural collocation, or stiff template-like wording a learner would build). Must be clearly odd, not merely dull. |
| `ungrammatical` | Other grammar errors in the sentence (e.g. broken verb or adjective conjugation, invalid tense/form elsewhere in the sentence) that make it clearly ungrammatical. |

**Do NOT use `connection` or `missing_target`.** Never corrupt the direct conjugation or attachment immediately before/after the target form (code generates `connection` errors separately).

## Strict rules

1. **Keep the target form present**: Every output `text` MUST still contain this grammar point in a form matching at least one regex in `target_forms` (including for `lookalike` errors).
2. **Clearly wrong, no ambiguity**: A native speaker must immediately judge the sentence wrong. Do not rely on borderline preferences, punctuation-only changes, or typos that make the sentence unreadable gibberish.
3. **Realistic learner errors**: Match the point's JLPT level (`level`). Do not make mechanical random character swaps; make mistakes real learners actually make (wrong particle choice, register mix, semantic misuse, lookalike confusion, literal translation, conjugation slip).
4. **One clean Japanese sentence**: Keep one sentence only (no multiple sentences), no brackets or annotations, no romaji, no `✗`/`×` marks, no explanations inside `text`.
5. **Distinct from source and each other**: Never output `source_text` unchanged, and never repeat the same `text` twice.
6. **`register`**: Set to `"casual"`, `"polite"`, or `"written"` to reflect the sentence's main/intended style.
7. **`note`**: Concise English explanation of what is wrong, **15 words or fewer**.
8. **`source_text`**: Copy the exact source sentence verbatim from the list below.

## Output format

Output **ONLY** JSON lines (JSONL) — one JSON object per line, with no markdown code fences, no numbering, no headers, and no commentary before or after:

{"text": "...", "label": "incorrect", "error_type": "meaning|lookalike|particle|register|unnatural|ungrammatical", "register": "casual|polite|written", "note": "<=15 English words", "source_text": "..."}

## Examples

{"text": "毎日練習したばかりに、試験に合格できた。", "label": "incorrect", "error_type": "meaning", "register": "casual", "note": "ばかりに requires an undesirable result, not passing an exam.", "source_text": "ちょっと油断したばかりに、試合に負けてしまった。"}
{"text": "日本語が上手になるために、毎日勉強しています。", "label": "incorrect", "error_type": "lookalike", "register": "polite", "note": "Uses ために with non-volitional なる where ように is required.", "source_text": "試験に合格するために、毎日勉強しています。"}
{"text": "図書館に本を借りてから、家に帰りました。", "label": "incorrect", "error_type": "particle", "register": "polite", "note": "Uses に instead of で for the location of borrowing.", "source_text": "図書館で本を借りてから、家に帰りました。"}
{"text": "昨日は雨だったし、今日はとても寒いですが、明日も雨だろ。", "label": "incorrect", "error_type": "register", "register": "polite", "note": "Clashes polite です with rough casual だろ in one sentence.", "source_text": "昨日は雨だったし、今日はとても寒いです。"}
{"text": "私は水を体に入れたいです。", "label": "incorrect", "error_type": "unnatural", "register": "polite", "note": "Grammatical, but natives say 水を飲みたい.", "source_text": "冷たい水を飲みたいです。"}
{"text": "昨日、友達の家へ行きて、財布を忘れてしまいました。", "label": "incorrect", "error_type": "ungrammatical", "register": "polite", "note": "行きて is an invalid て-form; should be 行って.", "source_text": "昨日、友達の家へ行って、財布を忘れてしまいました。"}

## Point card

{{CARD}}

## Source sentences

{{SENTENCES}}
