# C6 (r5): learner-style correct answers (training data)

The sentence grader rejects too many plain, correct sentences from learners. Its training data has few short, simple, correct sentences: most correct rows are long Tatoeba sentences, and most short rows are wrong. You write the short, plain, correct sentences a good learner types when practising one grammar point in the app. **Correctness matters more than speed**: one wrong sentence labelled correct teaches the grader a mistake.

## Input

For each point id you are given, read its card: the line with that `point_id` in `ml/sentence-grader/data/cards.jsonl`. It has `level`, `title`, `meaning`, `structure`, `formality`, `target_forms` (regexes the app requires), `nuances`, `common_mistakes`, `comparisons` and `examples`.

Read nothing else under `ml/sentence-grader/data/` or `ml/sentence-grader/eval/`, and no train, validation or eval files. **Don't use the card's `sentence_prompts` as your situations**: they belong to a held-out test, so invent your own everyday situations.

## Output

One file per point: `ml/sentence-grader/data/claude/C6/<point_id>.jsonl`, exactly 6 lines, one JSON object per line, UTF-8, no other text:

```
{"text":"...","label":"correct","register":"polite","situation":"Telling a friend you finished lunch","model":"claude"}
```

- `text`: one sentence, the way a **good learner at that JLPT level** would write it.
  - **Short and plain.** N5–N3: usually 6–18 characters, never over 30. N2/N1: usually 10–25, never over 40. At least two of the six under 12 characters when the point allows it. Vary the length.
  - **Uses this point, in the sense of this card** (its `meaning` and `nuances`, not a lookalike sense of the same form), and matches one of the `target_forms` regexes.
  - **Natural, correct Japanese** that a native speaker accepts without hesitation, register consistent through the sentence. Use the card's `formality`; where it allows both, mix polite and casual.
  - Vocabulary and kanji at or below the point's level. Everyday topics: school, work, food, weather, family, shopping, travel, hobbies.
  - Six different sentences: different subjects, verbs and situations. Not a copy or near-copy of the card's `examples`.
  - Ends in 。 or ？ (or ！ when natural). No romaji, furigana, quotes or explanations.
- `register`: `casual`, `polite` or `written`.
- `situation`: what the learner is saying, in English, at most 12 words.
- `model`: always `"claude"`.

## Check your work

After writing each batch of about 5 files, run from the repo root:

```
npm --prefix ml/sentence-grader run validate -- --task C6 --only <id1>,<id2>,...
```

It removes every bad line from the file and says why (format, length, the app's prechecks such as the target form and copies of examples, duplicates, too close to a held-out sentence). Write a replacement for each removed line and rerun until every file shows `6 ok` and `done`.

Before you finish, re-read each file once as a strict native-speaker reviewer: is every sentence really natural, really correct, and really this point in this card's sense? Replace anything doubtful, then validate again.
