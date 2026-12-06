# Sentence practice: how it works, in plain words

A short summary of the feature and how the grader is built. The full detail is in [`specs/sentence-practice.md`](specs/sentence-practice.md); progress is in its milestone table (§13) and in `ml/sentence-grader/DECISIONS.md`.

## What the learner sees

At the end of a lesson's quiz, the app asks the learner to write their own Japanese sentence using the grammar point they just learned (for example, "Say that as winter comes, the days get shorter" for につれて). The app grades it on the phone, with no internet:

- **Correct:** a ✓ on that grammar point, and a pencil badge on the map.
- **Not quite:** a short hint about the kind of mistake (wrong form before the point, wrong particle, the meaning doesn't fit, …).
- **Unsure:** the app says so instead of marking it wrong. Telling a learner a good sentence is wrong is the worst outcome for motivation.
- **"I think this is right":** the learner can disagree. These reports feed later retraining.

## How a sentence is graded

1. **Pattern check.** Each grammar point has a few text patterns (`target_forms` in `content/sentences/points.json`) for the shapes it takes. If the sentence doesn't contain the point at all, the app says so straight away.
2. **The model.** A small AI model on the phone decides whether the point is used correctly and, if not, what kind of mistake it is.

Today only the pattern check exists, and the feature shows only in development builds. The model is what's being built.

## How the model works

**Input:** the grammar point plus the learner's sentence, e.g. `[につれて] 冬になるにつれて、日が短くなる。` The point matters: the same sentence can be right for one point and wrong for another, so the question is always "is this a correct use of *this* point?"

**Inside:**
1. The text is cut into small pieces (tokens), roughly word and sub-word chunks.
2. A small "reader" network, ModernBERT (about 70 million parameters), which already knows general Japanese, turns each token into numbers that capture its meaning *in context*. 連れて next to 子どもを gets different numbers from につれて next to 冬になる.
3. Small classifier layers on top turn that into scores.

**Output:**
- the probability that the sentence is correct (e.g. 0.94);
- if not, the most likely error type (`connection`, `particle`, `lookalike`, `register`, `meaning`, `unnatural`, `ungrammatical`), which picks the hint the app shows.

**Learning:** the model sees tens of thousands of labelled examples. Each wrong guess nudges its internal numbers slightly toward the right answer. After enough rounds it has learned what correct use of each point looks like.

**Calibration:** raw scores tend to be overconfident. Calibration adjusts them so "0.9" really means right about 90% of the time. Then two cut-offs decide the answer: above the high one is ✓, below the low one is "not quite", and in between is "unsure".

**On the phone:** the model is converted to Apple's Core ML format, downloaded once, and then runs offline in a fraction of a second.

## How it's built, step by step

Each step feeds the next. Script names are in `ml/sentence-grader/scripts/`.

1. **Point cards** (`01_cards.ts`). For each of the 421 grammar points, gather its meaning, structure, lesson examples and patterns. Every later step uses these.
2. **Correct sentences** (`02_positives.ts`). Kaeru's own lesson examples plus Tatoeba sentences written by native speakers. The patterns decide which point each sentence belongs to. At most 400 per point, so common points don't drown the rest.
3. **Code-made mistakes** (`04_corrupt.py`, rules in `config/corruptions.json`). Break correct sentences in known ways: 食べながら → 食べるながら (wrong form before the point), a swapped particle, a look-alike grammar point. The code knows what it broke, so the label comes for free.
4. **Spot check of the code (C4).** An AI reviews a random 3% of the broken sentences: is it really wrong, and is the label right? Rules wrong more than 10% of the time are turned off.
5. **AI-written sentences (C3).** Code only makes mechanical mistakes; learners also make subtle ones. For every point, an AI writes 13 wrong sentences (6 wrong meaning, 4 unnatural, 3 broken grammar elsewhere), plus extra correct ones where Tatoeba had too few.
6. **Assemble and split** (`05_assemble.ts`, `06_split.ts`). Mix everything, aim for about 40% correct and 60% wrong with no error type over 30%, remove near-duplicates, and split into training and validation sets.
7. **AI-reviewed rows** (`data/claude/reviewed.jsonl`). An AI grades 1,500 sentences from the pipeline. `05_assemble.ts` applies those labels, drops rows that don't use their point (along with their kana copies and corruptions), and always keeps the reviewed rows. Evaluation uses the 10% validation split.
8. **Train** on the Windows laptop's NVIDIA GPU (`09_train.py`).
9. **Calibrate** (`10_calibrate.py`).
10. **Convert to Core ML** on a macOS GitHub runner, and check the converted model gives the same answers as the original (`11_convert.py`, `12_parity.py`).
11. **Release gate** (`13_evaluate.py`). On the validation split, it must accept at least 92% of correct sentences.
12. **Into the app.** A native module (`modules/kaeru-grader/`), the model download, then a beta with real learners. The BETA label comes off after about a month of good results.

## Why clean data matters

The model only learns what the examples show. The C4 spot check found "loose matches", where a pattern catches a word that isn't the grammar point: the につれて pattern also matched 連れて ("take someone along"). The code then "broke" sentences that never used the point, and that would teach the model nonsense. So the patterns are tightened and the code-made mistakes are regenerated before training.

## How much data

Current dataset, 2026-12-06 (`ml/sentence-grader/reports/dataset-2026-12-06.md`):

| Source | Available | Label |
|---|---|---|
| AI-written (C3) | about 9,900 | 5,479 wrong (2,526 meaning, 1,685 unnatural, 1,268 ungrammatical), the rest correct |
| Code-made mistakes (D4) | 34,033 (plus kana-only copies) | wrong |
| Kaeru lesson examples | 2,106 | correct |
| Tatoeba (native speakers) | 106,454 matches, up to 400 per point | correct. Far more than the mix can use |

**Dataset: 38,292 rows** (15,317 correct, 22,975 wrong), split into 34,460 for training and 3,832 for validation. This includes 1,500 AI-reviewed rows (249 relabelled, 52 dropped for not using their point along with their kana copies and corruptions).

The size is set by the rule that no error type may be over 30% of the dataset. Code-made `connection` errors are the large majority of wrong sentences (about 26,000), so the cap keeps 11,487 of them, and correct sentences are then cut to keep the 40/60 mix. Raising the cap to 40% would give about 58,000 rows, but with `connection` making up two thirds of the wrong ones. More rows of other error types (more C3 sentences, more particle and lookalike rules) is the way to grow the set without that imbalance.

The pilot dataset (40 points, `ml/sentence-grader/reports/dataset-2026-12-04.md`) had 5,900 rows, and a pilot model trained on it learned.
