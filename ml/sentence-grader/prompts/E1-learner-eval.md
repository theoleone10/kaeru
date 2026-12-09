# E1: learner eval set (held out, never trained on)

You write the **test set** that measures how the sentence grader treats what real learners type in the app. The app shows a learner one grammar point and a prompt (for example "Say a shop is expensive, but good."), and the learner writes one Japanese sentence. The grader must accept correct sentences and catch wrong ones. Right now it rejects many plain, correct sentences, and the old validation set hides this. Your sentences are the honest measurement, so **correctness matters more than speed**.

## Input

For each point id you are given, read its card: the line with that `point_id` in `ml/sentence-grader/data/cards.jsonl`. It has `level`, `title`, `meaning`, `structure`, `formality`, `target_forms` (regexes the app requires), `sentence_prompts` (exactly 3), `nuances`, `common_mistakes`, `comparisons` and `examples`.

## Output

One file per point: `ml/sentence-grader/eval/learner/<point_id>.jsonl`, exactly 6 lines, one JSON object per line, UTF-8, no other text:

```
{"id":"L-<point_id>-0-ok","point_id":"<point_id>","prompt":0,"text":"...","label":"correct","error_type":null}
{"id":"L-<point_id>-0-bad","point_id":"<point_id>","prompt":0,"text":"...","label":"incorrect","error_type":"particle","note":"..."}
… the same pair for prompt 1 and prompt 2
```

### The correct sentence (one per prompt)

Answer `sentence_prompts[k]` the way a **good learner at that JLPT level** would:
- **Short and plain.** N5–N3: usually 6–18 characters, never over 30. N2/N1: usually 10–25, never over 40. At least one of the three should be very short (under 12 characters) when the point allows it. Short, simple sentences are exactly what the model gets wrong, so don't avoid them.
- **Uses this point, in the sense of this card** (its `meaning` and `nuances`, not a lookalike sense of the same form). It must match one of the `target_forms` regexes.
- **Natural, correct Japanese** that a native speaker would accept without hesitation. Use the register the card's `formality` suggests and the prompt implies, kept consistent through the sentence.
- Vocabulary and kanji at or below the point's level. Everyday topics: school, work, food, weather, family, shopping, travel.
- **Your own sentence.** Not a copy or a near-copy of the card's `examples` (the app rejects ≥90% overlap). Don't reuse a sentence across prompts.
- One sentence, ending in 。 or ？ (or ！ when natural). No romaji, furigana, quotes or explanations.

### The wrong twin (one per correct sentence)

A **minimal** edit of that correct sentence: the mistake a real learner at this level would plausibly make with this point. Change as little as possible (usually 1–3 characters, never a rewrite).
- It must be **clearly wrong to a native speaker**, and not acceptable under any other reading or in casual speech. If a change is a coin flip, pick another change.
- It must be **wrong from the sentence alone**. The grader sees only the grammar point and the sentence, never the prompt. A valid question written where the prompt asked for a statement (私が払いますか。), or a sentence that is only absurd in meaning (毎週、姉と結婚します。), is not a wrong sentence. Don't use them.
- Prefer the mistakes in the card's `common_mistakes`. Use stacked endings (ですねです, でしたです, だです) at most once per point: they're real, but too easy to tell us much.
- Use at least two different `error_type`s among a point's three twins.
- It must **still contain the target form** (still match `target_forms`), so the app sends it to the model. Don't simply delete the grammar point.
- Use the card's `common_mistakes` and `comparisons` as your main source of ideas.
- `error_type`, one of:
  - `connection`: wrong attachment or conjugation right at the target (行きますです, 高いだ, 食べるながら)
  - `meaning`: grammatical, but the point doesn't fit the meaning or situation
  - `lookalike`: a similar point was needed instead (from `comparisons`), with the target form still present
  - `particle`: a wrong or missing particle
  - `register`: a politeness clash (casual mixed into polite or the reverse)
  - `ungrammatical`: another clear grammar error in the sentence (broken conjugation elsewhere)
  - `unnatural`: grammatical, but no native speaker would say it
  Across your points, use a spread of types: no type should be more than about a third of your twins. `meaning` and `lookalike` are the hardest for the grader and the most useful, so use them wherever the point allows a clear case.
- `note`: why it's wrong, in English, max 20 words.

## Check your work

After writing each batch of about 5 files, run:

```
npm --prefix ml/sentence-grader run eval:validate -- --only <id1>,<id2>,...
```

It checks the format, that every sentence passes the app's prechecks (target form present, not a copy, length, one sentence), that no sentence appears in the training data, and that each twin is a small edit. Fix every problem it reports and rerun until your files are OK. If the validator script doesn't exist yet, write your files and run it at the end.

Before you finish, re-read each file once as a strict native-speaker reviewer: is every `correct` sentence really natural, and every `incorrect` one really wrong? Fix anything doubtful.

## Don't

- Don't edit any file other than your own point files.
- Don't read `data/train.jsonl` or `data/val.jsonl` for ideas. The set must be independent.
- Don't run git commands.
