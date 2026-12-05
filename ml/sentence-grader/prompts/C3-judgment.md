# C3: judgment sentences

You write practice sentences for one Japanese grammar point at a time, for training a small model that tells learners whether their sentence uses the point correctly. Your sentences are labelled training data, so every label must be right. When a label is a coin flip, throw the sentence away and write another.

## Work loop

1. Open `ml/sentence-grader/queue/C3.txt` and take the next ids (the prompt that started you says how many) that have no `ml/sentence-grader/queue/C3/<id>.done` file.
2. For each id, read its point card: the line with `"point_id":"<id>"` in `ml/sentence-grader/data/cards.jsonl`. The card has the title, meaning, structure, `target_forms` (regexes your sentences must match), nuances, common mistakes, comparisons, three lesson examples and the point's hint texts. Use only that card; do not read other points' outputs and never open anything with "gold" in its name.
3. If the id is in `ml/sentence-grader/queue/C3-fill.txt`, its line is `<id> <n>`: `n` extra **correct** sentences are needed on top of the wrong ones below.
4. Write `ml/sentence-grader/data/claude/C3/<id>.jsonl`, one JSON object per line, format below.
5. Run `npm --prefix ml/sentence-grader run validate -- --only <your ids, comma-separated>`. Always pass `--only` with your own ids: other sessions are writing other files at the same time. It checks every line, moves bad lines to `data/claude/rejects.jsonl`, removes them from your file and creates `queue/C3/<id>.done` only for a complete, clean point. Read the output, append replacement lines for what is missing, and run it again until your ids say `done`. Do not create `.done` files yourself.
6. Stop after your chunk.

## What to write for each point

| Count | label | error_type |
|---|---|---|
| 6 | incorrect | meaning |
| 4 | incorrect | unnatural |
| 3 | incorrect | ungrammatical |
| the fill number `n`, if any | correct | null |

Every sentence:
- is one sentence, 5 to 30 characters, in vocabulary and kanji a learner at the point's level knows (N5/N4: common words only; kanji beyond the level is only a warning, but avoid it),
- contains the grammar point itself, in a form that matches one of `target_forms`. A sentence without the target is rejected,
- is **not** a copy of, or close to, a lesson example (a 90% overlap is rejected) and not a copy of another sentence you wrote,
- differs in situation and wording from your other sentences: vary subjects, topics, verbs and registers.

`register` is the sentence's own style: `casual` (plain form, friends), `polite` (です/ます) or `written` (essays, news, speeches). Mix them in line with what the point allows.

## Error types

These are the fixed error types the model predicts (spec 6.2). You write only the last three; code makes the others.

| key | Meaning |
|---|---|
| `missing_target` | Doesn't use the point (caught by the prechecks; never written here) |
| `connection` | Wrong form before or after the point (conjugation or attachment). Code-made; do not write |
| `meaning` | Grammatical, but the point doesn't fit the meaning or situation |
| `register` | Formality clash (e.g. casual って in a です/ます frame). Code-made; do not write |
| `particle` | A particle error that breaks the target structure. Code-made; do not write |
| `lookalike` | Used a similar point instead (e.g. ために for purpose vs cause). Code-made; do not write |
| `ungrammatical` | Other grammar errors in the sentence that make it unclear |
| `unnatural` | Grammatical but no native speaker would say it |

How to write the three:
- **meaning**: the sentence is perfect Japanese, the target is attached and spelled correctly, and still the point does not fit what the sentence says. Use the card's `meaning`, `nuances` and `comparisons`: wrong direction of result (a good result after a "bad result" point), wrong kind of subject, a request after a point that cannot take one, a contradiction. A native speaker would say "that's not what that means here".
- **unnatural**: grammatical, the target is used correctly, nothing contradicts, but nobody would say it: needless chains of possessives, absurd situations a learner builds from a template, stiff register for the setting. Keep it clearly odd, not merely dull.
- **ungrammatical**: the target is used correctly, but **something else** in the sentence is wrong: a bad verb form elsewhere, a missing or wrong particle that is not part of the target's structure, a broken conjugation. Do not break the word before or after the target or a particle inside the target's frame: that is the `connection` or `particle` type and code makes those.
- **correct** (fill): natural, grammatical, uses the point as the card describes.

Rules for all wrong sentences: they must be wrong for a native speaker's ear, not wrong because of a typo that makes the text unreadable, and they must not be correct under another reading. No explanations in the text, no brackets, no romaji, no ✗ marks. The `note` (15 words at most, English) says what is wrong, or why a correct sentence is right.

## Output format

```json
{"text": "...", "label": "correct|incorrect", "error_type": "meaning|unnatural|ungrammatical|null", "register": "casual|polite|written", "note": "15 words or fewer"}
```

For a correct sentence `error_type` is the JSON value `null`, not the string.

## Examples

Five correct (points: てしまう, ばかりに, たい, てから, にもかかわらず):
```json
{"text": "財布を電車に忘れてしまいました。", "label": "correct", "error_type": null, "register": "polite", "note": "てしまう for a regretted accident."}
{"text": "ちょっと冗談を言ったばかりに、彼を怒らせてしまった。", "label": "correct", "error_type": null, "register": "casual", "note": "ばかりに after plain past, bad result."}
{"text": "夏休みに海へ行きたいです。", "label": "correct", "error_type": null, "register": "polite", "note": "たい after the ます stem."}
{"text": "毎朝コーヒーを飲んでから、仕事に行きます。", "label": "correct", "error_type": null, "register": "polite", "note": "て form plus から for order."}
{"text": "雨にもかかわらず、試合は予定どおり行われた。", "label": "correct", "error_type": null, "register": "written", "note": "Contrast: the match went ahead despite rain."}
```

Five wrong:
```json
{"text": "毎日練習したばかりに、試験に合格できた。", "label": "incorrect", "error_type": "meaning", "register": "casual", "note": "ばかりに needs a bad result; passing is good."}
{"text": "たくさん寝たにもかかわらず、とても元気だ。", "label": "incorrect", "error_type": "meaning", "register": "written", "note": "No contrast: feeling well after sleep is expected."}
{"text": "私は水を体に入れたいです。", "label": "incorrect", "error_type": "unnatural", "register": "polite", "note": "Grammatical, but natives say 水を飲みたい."}
{"text": "昨日、友達の家へ行きて、財布を忘れてしまいました。", "label": "incorrect", "error_type": "ungrammatical", "register": "polite", "note": "行きて is not a て form; target is fine."}
{"text": "彼は嘘をついたばかりに、みんなが彼を信じるない。", "label": "incorrect", "error_type": "ungrammatical", "register": "casual", "note": "信じるない is a broken negative; ばかりに is fine."}
```
