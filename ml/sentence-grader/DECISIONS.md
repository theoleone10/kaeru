# Decisions

Dated log of choices for the sentence grader (terms check, labeler choice, model choice).

## 2026-12-01 — Terms check (§7.1)

Checked today by reading the live pages.

**Anthropic Consumer Terms** (https://www.anthropic.com/legal/consumer-terms), "Effective: Oct 8, 2025".
- Section 3 "Use of our Services", prohibited item 2 reads: "To develop any products or services that compete with our Services, including to develop or train any artificial intelligence or machine learning algorithms or models or resell the Services."
- The Consumer Terms don't name Claude Code. They cover Claude.ai, Claude Pro "and other products and services that we may offer for individuals, along with any associated apps, software, and websites."

**Anthropic Usage Policy** (https://www.anthropic.com/legal/aup), page shows "Effective: Nov 12, 2026".
- It names Claude Code as covered ("apps (such as Claude.ai and Claude Code)").
- Under "Universal Usage Standards" → "Do Not Abuse Our Platform": "Use outputs to train an AI model (e.g., “model scraping” or “model distillation”) without prior authorization from Anthropic".
- This policy also covers the API, so the spec's API fallback (§7.5.3) does not by itself avoid this clause.

**Decision** (made by the owner, 2026-12-01): proceed as the spec says.
- The owner reads the Consumer Terms clause as aimed at products that compete with Anthropic's services. A small on-device grammar-checking classifier does not compete.
- C1–C2 (app content and corruption config) are ordinary software work.
- C3–C4 run in Claude Code sessions on the subscription, as §7.5.2 describes.
- The owner accepts the risk from the Usage Policy's "train an AI model … without prior authorization" clause. This reading does not settle that clause.

**Revisit:** if the terms change, or before P3 (the full C3–C4 run).

**Fallbacks if this changes:**
- Ask Anthropic for authorization.
- Drop Claude-written training data and have the native speaker cover C3/C4.

## 2026-12-03 — Content review (§13 P1)

The owner reviewed the C1 and C2 content for all levels (N5 to N1), using the sheets in `docs/content-review/`.

- P1 is done.
- P2 (pilot) is started.

## 2026-12-04 — Pilot choices made by the owner

- Turned off seven politeness rules (`register:0` for n5-da, deshita, desu, masen, masenka, mashita, masu). Claude's spot check called endings like ますだ broken grammar, not a politeness mistake. They are listed in `disabled_rules` in `config/pipeline.yaml`.
- Tatoeba sentences must belong to a native speaker. An English link no longer counts.
- Other rules stay on until the native speaker's grades are in. The pilot sheet was drawn before these two changes and stays valid for grading.

## 2026-12-05 — Full run started without the native grades (§7.6)

- The owner chose to skip the native speaker's pilot grading for now and start P3. `out/pilot-sheet.csv` stays ungraded. When grades arrive, check rule error rates and C3 agreement against them and turn rules off then.
- Until then, rules are kept or cut using Claude's C4 spot check only (threshold still 10%).
- C3 and C4 run as Claude Code subagents (subscription path, §7.5.2). The terms were not re-checked before this step.
- OmniRoute (free third-party models) was tried for C3 fill sentences and rejected: most of its "correct" やがる sentences were broken Japanese.
- Pilot C4 batches renamed `C4-P1`..`C4-P3`; the full sample is `C4-01`..`C4-11` (1,034 of 34,465 corruptions, 3%).

## 2026-12-05 — Gemini writes C3 from chunk 36 on

- The owner now has Google AI Pro (Gemini, through the Antigravity CLI) and chose to trust Gemini for C3. The earlier choices to keep C3 on Claude and to reject third-party models were made before Gemini was available.
- From chunk 36, C3 sentences are written by Gemini 4 Neon (high effort) via `~/.claude/bin/gem pro`, one call per point, with the same prompt (`prompts/C3-judgment.md`) and the same validator.
- Claude coordinates the run and spot-checks the output. It does not rewrite every line.
- Chunks 1–35 stay as Claude wrote them. Report Gemini's share in the dataset report, so its labels can be checked separately against the gold set.
- Google's terms on training models with Gemini output were not checked before this step.

## 2026-12-05 — First full dataset: keep the 30% cap per error type

- The first full assemble gave 38,532 rows (15,413 correct, 23,119 wrong; train 34,677, val 3,855), below the spec's 80k–120k estimate.
- The size is set by `assemble.max_error_type_share: 0.3`. About 26k of the code-made errors are `connection`, and the cap keeps 11,559 of them. A 40% cap would give about 58k rows, with `connection` making up two thirds of the wrong ones.
- The owner chose to keep 30% for the first model, so the error types stay balanced. A 40% cap can be tried in P4 and compared on the gold set.
- To grow the set without that imbalance, add other error types: more C3 sentences, more particle and lookalike rules.

## 2026-12-06 — No gold set and no native speaker; the AI-graded sheet becomes training data

- The 1,500 sentences drawn for the gold set were graded by an AI, not a native speaker. The owner chose to drop the gold set and the native-speaker steps (pilot grading and gold grading) for this project.
- The grades are in `data/claude/reviewed.jsonl`. In `05_assemble.ts` they replace the pipeline's labels (249 rows changed), sentences graded `missing_target` leave the dataset with their kana copies and corruptions (52 rows), and reviewed rows are always kept by the balancing step.
- `06_split.ts` no longer excludes anything; the gold and pilot sheet scripts are removed. The model is evaluated on the 10% validation split instead, so the release gate (§7.12) measures agreement with the pipeline and AI labels, not with a native speaker.
- Possible later step: have a native speaker grade a fresh held-out sample, especially real learner sentences from the beta, as an independent check (spec §15).
- The gold files stay in `private/gold-backup/2026-12-05/` (gitignored).

## 2026-12-06 — N1 may sit 9 points below overall in the release gate

- r2-70m (70m, after a second Gemini C3 round of 1,495 N1 sentences) passes every gate check except N1 wrong caught: 88.0% against 91.2% needed (overall 96.2% minus 5). N1 correct accepted is 91.8%.
- Calibration (§7.10) lets N1 reach 10% false accepts while keeping false rejects at 5% or less; at those limits N1 cannot be within 5 points. A scan of every threshold pair on N1 validation found one passing setting: a single cut-off that passes by under one sentence and raises N1 false rejects to about 9%, breaking the 5% limit.
- The owner chose to allow N1 up to 9 points below overall instead, keeping false rejects low (risk 1 in the spec). Other levels keep 5 points, and the 85% overall floor still applies.
- More N1 C3 data can still narrow the gap later.

## 2026-12-06 — Ship 130m; N1 exception tightened to 6 points

- 130m was retrained on the r2 data (r2-130m). PyTorch eval on validation, 70m vs 130m: balanced accuracy 96.4% vs 97.4%, correct accepted 96.0% vs 97.4%, wrong caught 96.2% vs 97.2%.
- The gain is mostly in N1: correct accepted 91.8% vs 97.4%, wrong caught 88.0% vs 92.2%; after calibration N1 false rejects drop from 4.9% to 2.6%.
- The spec's rule (§7.9) ships 130m only at +3 points of balanced accuracy; the gain is +1.0. The owner chose 130m anyway, because the gain is in the level that was failing and in false rejects (risk 1).
- With 130m, N1 sits 5.03 points below overall on wrong caught (92.17% vs 97.20%), so the N1 exception is tightened from 9 to 6 points instead of removed.
- 130m still has to meet the spec's size limit: its int8 Core ML file must be 150MB or less, checked on the macOS runner.

## 2026-12-07 — Ship fp32 from a GitHub release

- Ship the `r2-130m` model in Core ML fp32 (529 MB; 429 MB zipped).
- Every int8 attempt failed the parity gate: per-tensor and per-channel int8 (134 MB) had max logit diff 1.21 and 99.8% verdict agreement (needs 99.9%), and per-block int8 needs iOS 18 in `coremltools` while the app targets iOS 16.
- Because fp32 is used, the 150MB int8 size target in §7.9 is not met, and learners download ~429 MB before sentence practice works.
- Core ML release gate passed on the macOS runner (run `47862825652`): correct accepted 97.40%, wrong caught 97.20%, unsure 0.00%, right error type 97.44%, and N1 97.39% / 92.17% (within the 6-point exception).
- fp32 parity passed with max logit diff 0.0028 and 100% agreement on verdicts and error types.
- Model is delivered from a public GitHub release instead of Supabase Storage (whose free plan caps files at 50 MB, egress at ~5 GB/month, and storage at 1 GB); `14_publish.ts` (Supabase `grader-models`) is not used for this model.
- Release `grader-r2-130m` (pre-release) on `github.com/theoleone10/kaeru` holds `KaeruGrader.mlpackage.zip`, `tokenizer.json`, `manifest.json`, `eval-r2-130m.md`, and `parity.json`, at `https://github.com/theoleone10/kaeru/releases/download/grader-r2-130m/<file>`. Weights are public; the owner accepted that.
- A smaller model (int8 with heads kept in fp32, fp16, or iOS 18 per-block int8) can replace it later.

## 2026-12-07 — Add synthetic junk negatives and a 95% junk rejection gate

- Measured on `r2-130m`: despite 97% validation accuracy, the model accepts trivial junk containing the target span with `p > 0.94` (e.g., `です`, `あいうえおです。` for `n5-desu`; `さえあれば`, `さえば`, `あいうえおさえあれば。` for `n3-sae-ba`). Every negative in training had been a real sentence with a single corruption, so "target present and locally fluent" was enough to pass.
- Added `scripts/04b_junk.py` (D4b) to generate deterministic synthetic junk negatives (`bare`, `kana_pad`, `shuffle`, `salad`, `truncate`; labelled `incorrect` / `ungrammatical`, `source: "junk"`) sampled at `junk.sample_rate` in `config/pipeline.yaml` (~10–15% of wrong rows after `05_assemble.ts`), keeping `source_id` tied to the parent positive so `06_split.ts` keeps them in the same split.
- Added `scripts/04c_junk_eval.py` to build a ~1,500-row held-out junk eval set (`data/junk_eval.jsonl`, never trained on) strictly from validation parents with a separate seed and two unseen junk types (`repeat`, `lesson_kana`) to check generalization beyond the training junk templates.
- Added a release gate check in `scripts/13_evaluate.py`: `junk rejected >= 95%` (`JUNK_GATE = 0.95`, verdict not `accept` under the model's per-level thresholds), reported overall, per `junk_type`, and per level on both PyTorch and Core ML evaluation paths.

## 2026-12-07 — Handoff via GitHub pre-release grader-handoff-<run> instead of Supabase

- The training-to-macOS handoff now uploads directly to a GitHub pre-release tagged `grader-handoff-<run>` via `gh` instead of Supabase Storage: one less service, and no 50 MB chunking.

## 2026-12-07 — Don't use Apple's on-device model (Foundation Models) as a grader

- Measured on 1,000 stratified val rows plus 150 junk rows, Apple's model on macOS 26 against `r3-130m`, same rows (`reports/apple-fm-eval-2026-12-07.md`). Correct accepted: 48.2% for Apple vs 98.6% for ours. Wrong caught: 60.1% vs 94.7%. Error type: 18.9% vs 95.9%. Junk rejected: 97.3% vs 99.3%. Latency about 1 s.
- It accepts plain mistakes (音楽を聞いたながら, 川に魚があります), rejects half the correct sentences (N5: 24% accepted), labels almost every error `connection`, and its explanations are often wrong. So it isn't safe for verdicts or for explanations.
- The rows come from the same pipeline as our training data, which flatters our model, but Apple fails on easy cases, so a better prompt won't close the gap.
- The eval tool (`apple-eval/`, `scripts/16_apple_sample.py`) was removed after this run; it is in git history (commit 5d1a3e3).
- **Revisit:** only if Apple ships a much stronger base model, or if custom adapters become worth their cost (~160 MB, retrained for every base-model update, entitlement needed).

## 2026-12-08 — Gemini learner-style errors (C5) and r4-130m

- Rule corruptions don't look like real learner mistakes, and Lang-8 isn't licensed for a paid app. So Gemini (Neon) now writes learner-style wrong versions of Tatoeba sentences the dataset doesn't use (`scripts/c5_generate.ts`, `prompts/C5-learner-errors.md`, 6 sources per point), with error types meaning/lookalike/particle/register/unnatural/ungrammatical, never connection. Points with no unused Tatoeba (most of N1) take their sources from the train split only, never val. Validated like C3, except the length limit is `tatoeba.max_chars`, because the sources run to 40 characters.
- Also: `04_corrupt.py` `pick()` prefers a non-connection type first, and `positives.cap_per_point` went from 400 to 800.
- Coverage in this round (Gemini weekly quota): N5 87/96 points, N1 65/65, N2 52/79 (generated after r4 trained), N3/N4 none. Rows: 1,984 in r4.
- r4-130m (88,470 rows) against r3-130m on the same new val split: correct accepted 98.16 vs 98.59, wrong caught 97.38 vs 95.82, error type 98.42 vs 98.13, junk 97.07 vs 97.00. N1 wrong caught 91.46 vs 84.45 (r3 fails the gate on the new val), N1 correct accepted 95.60 vs 99.00. On LLM-written rows (C3 + C5): wrong caught 89.64 vs 79.76, correct accepted 94.94 vs 98.18.
- Ship r4. The cost is a stricter model on correct N1 sentences. Next round (r5): finish N2–N4 once the quota resets, and add more correct N1 examples.

## 2026-12-08 — Ship int8 (per-channel): the parity gate judges answers, not raw logits

- The fp32 model is 529 MB on the phone. The r4 `int8-channel` candidate is 128 MB and agrees with PyTorch on 99.95% of verdicts and 100% of error types (2,000 parity rows). It failed only the 0.02 max-logit-difference rule (max diff 1.10).
- That rule stood in for "gives the same answers", and the agreement rates measure that directly. `12_parity.py` now gates on finiteness, verdict agreement ≥99.9% and error-type agreement ≥99.5%. The logit difference is still reported. The selected package must still pass the full release gate on the macOS runner (`13_evaluate.py`).
- Candidates are tried smallest first, so `int8-channel` ships whenever it passes. It still runs on iOS 16.
- r4 is republished in place as `grader-r4-130m`, with int8 assets replacing fp32, so the version string doesn't change: a phone that already has the fp32 r4 keeps it until the model is deleted and downloaded again. Only the owner had r4 at that point.

## 2026-12-08 — int8 was slow on the phone; build fp16 instead

- The owner reported every check was much slower with the int8 r4 than with fp32. Weight-only int8 with an iOS 16 target dequantizes during inference, which apparently doesn't run on the fast path on their iPhone.
- `11_convert.py` now builds `fp16` and `fp32` candidates. int8 needs `--int8`. `12_parity.py` tries fp16 before fp32, so fp16 (about 265 MB, native on the Neural Engine) ships if it passes the answer-based parity gate and the release gate.
- Result (run 48131754988): fp16 overflowed (non-finite logits, 70.7% verdict agreement), so fp32 was selected and r4 is back to fp32 (529 MB). A plain fp16 conversion doesn't work for this model; mixed precision (attention and normalization kept in fp32) is the remaining way to shrink it without int8.
- Mixed precision (run 48138022344): fp16 only for `linear` and `gather` (projections and the embedding table), fp32 for the rest. 265 MB, 99.95% verdict and 100% error-type parity, release gate passed with the same overall numbers as fp32. r4 now ships as `fp16-mixed`. Its speed on the phone is still to be confirmed. If it's slow like int8, go back to fp32.

## 2026-12-08 — Learner eval set (E1): the real accuracy is lower than validation says

- The validation set comes from the same Tatoeba pool as training (and carries D2.3 sense-label noise), so it overstated accuracy. New held-out set `eval/learner/` (E1, `prompts/E1-learner-eval.md`): for every point, 3 short correct answers to its `sentence_prompts` plus a minimally edited wrong twin each, 2,526 rows over all 421 points. Written by Claude (Sonnet subagents), checked by `scripts/validate_learner_eval.ts` (the app's prechecks pass, not in train/val/positives, twin is a small edit). Never trained on: `05_assemble.ts` drops any row matching it. Not yet reviewed by a native speaker.
- `scripts/17_eval_learner.py` scores a run on it; new gate: correct accepted >= 92% (the spec's accept target).
- Results (PyTorch): r4 correct accepted 85.3%, wrong caught 83.8% (validation said 98.2% / 97.4%). r3 87.7% / 78.0%, r2 84.6% / 80.8%. All fail the gate.
- Worst on the easiest levels: r4 correct accepted N5 75.4%, N4 79.3%, N3 88.0%, N2 94.1%, N1 94.9%. Plain sentences are rejected with near-zero confidence (明日は晴れでしょう。 p=0.004, 公園に犬がいます。 p=0.013).
- Likely causes, from the training data: 81% of corrupted Tatoeba rows have no correct parent in train, and only 841 of Kaeru's 2,106 examples are in train as correct, while their corruptions are (e.g. この店は高いですが、おいしいでした is a negative but the correct example is absent); under 12 characters most rows are wrong (junk). Next (r5): pair every corruption with its correct parent, add all Kaeru examples as correct, add learner-style correct answers, length-balance; gate r5 on both validation and E1.

## 2026-12-11 — Claude finishes C5 (the points Gemini's quota left)

- Gemini's quota left C5 at 205 of 421 points (N5 87/96, N2 52/79, N1 65/65, N4 1, N3 none). The owner asked for Claude to write the rest instead of waiting for the quota. `c5_generate.ts --emit-prompts` now writes each point's filled prompt (same `prompts/C5-learner-errors.md`, same source picking) to `queue/C5/<point_id>.md`, and parallel Claude agents answer them following `prompts/C5-agent-brief.md`, then `validate_claude.ts`. Their rows carry `"model":"claude"`; the dataset report shows them as `claude-c5`, separate from `gemini-c5`.
- Result: 1,472 rows over the 216 remaining points (N4 629, N3 577, N2 209, N5 57; particle 526, meaning 342, ungrammatical 308, lookalike 146, register 124, unnatural 26), every point now has C5. About 7 rows per point against Gemini's ~10: the agents dropped any row a native could accept under another reading.
- Finding: for many points most C5 sources are false `target_forms` matches in `positives.jsonl` (さ in 高橋さん for n4-sa-particle, である for n4-te-aru, 〜しかった for n5-shika-nai, らしい inside 素晴らしい for n4-rashii). The agents skipped those or built a real use of the point in the source's situation. The same false matches sit in the training positives under the wrong `point_id`; tightening those regexes (or filtering positives by the precheck's target span) belongs in r5.
- Running the validator over all of C5 dropped 20 Gemini N2 rows that no longer pass the app's prechecks (14 too close to a lesson example, 5 missing the target, 1 over length).
- Dataset rebuilt from a fresh Tatoeba export (2026-12-11; the r4 export was 2026-12-04): 95,152 rows (r4: 88,470), train 85,634 / val 9,518. E1 still validates clean against it. Not trained yet: the r5 fixes from the E1 entry (corruptions paired with their parents, all Kaeru examples as correct, learner-style correct answers, length balance) come first.

## 2026-12-11 — r5 data: corruptions with their parents, every lesson example, learner-style answers, length balance, false matches out (not trained)

The fixes the E1 entry named, plus the false-match finding from the C5 entry. Data only: no model was trained, and r5 is still gated on both validation and E1.

- **False matches out** (`02b_target_check.py`, new step between 02 and 03): a Tatoeba positive is dropped when every `target_forms` match starts in the middle of one UniDic token (らしい in 素晴らしい, しか in 悲しかった, わ in 言わない, げ in 持ち上げる). 15,556 of 186,022 positives dropped; kept 170,466. Kaeru's own examples are never dropped. A point is exempt when the check would drop one of its Kaeru examples (UniDic merges the form into a longer word: 一日中, 汗まみれ, よかろう; 5 points) or when `target_check.exempt_points` names it (compound verbs: 飛び出す, 話しかける, 通り抜ける, 踏み切る, 読み終わる). Biggest drops: n2-ge 783 of 800 (17 real 〜げ left, fill from C3 needed), n4-me-ordinal 645, n2-mai 561, n2-eru-uru 522, n4-wa-kashira 496. Counts per point in `reports/target-check-2026-12-11.md`. Not caught: matches on a word boundary in another sense (である for n4-te-aru).
- **Corruptions paired with their parents** (`assemble.pair_parents`): a corruption or junk row is kept only with its correct parent, which then always stays; both share a split group. 52,945 wrong rows are paired, every one with its parent in the same split (train and val checked); 48 were dropped because their parent was a near-duplicate.
- **Every Kaeru example as correct**: 2,104 of 2,106 in the dataset (2 removed by the reviewed `missing_target` drop or dedupe), never downsampled.
- **Learner-style correct answers (C6)**: Claude agents wrote 6 short, plain correct sentences for each of the 421 points (2,526 rows, `prompts/C6-learner-correct.md`, `data/claude/C6/`), from the cards but not from their `sentence_prompts`, which E1 uses. The validator rejects precheck failures, duplicates of positives, and any sentence whose character-bigram Jaccard with an E1 sentence of the same point is 0.6 or more. 730 are under 12 characters; mean 14.7. Never downsampled: 2,517 in the dataset.
- **Length balance** (`length_buckets`, `min_bucket_correct_share` 0.35): under 8 characters correct went from 7% (153 of 2,093) to 35% (994 of 2,839); 8–11 from 28% to 46%. Under 12 in train: 43% correct.
- **Mix**: the pairing keeps more correct rows than the 40% target: correct 46.5% (54,909 of 118,138), wrong 63,229 (junk 6,536). No error type over 30% (connection 29.8%). Train 106,321 / val 11,817. (First pass; the second pass below changes these numbers.)
- **Next**: train r5 and gate it on validation and E1 together. If correct acceptance on E1 rises but wrong recall falls, lower `min_bucket_correct_share` or the C6 share before changing anything else.

## 2026-12-11 — r5 data, second pass: n2-ge filled, n5-conjunctions answered as a pair, C3 fill kept (not trained)

Theo asked to fix the two points the first pass left weak. Still data only: no model was trained.

- **n2-ge**: `02b_target_check.py` now takes `target_check.whole_token_points`; for those points (n2-ge) a match must also start and end on token boundaries, which removes 口げんか and げろ. 15,558 positives dropped (2 more); n2-ge keeps 15 real 〜げ (5 Kaeru, 10 Tatoeba). The step now puts any point it pushes under `positives.fill_below` on `queue/C3-fill.txt` (n2-ge needs 45). A Claude agent wrote 50 correct 〜げ sentences into `data/claude/C3/n2-ge.jsonl` (26 different げ words, each checked to be the UniDic suffix げ; highest bigram Jaccard with an E1 n2-ge sentence 0.35). In the dataset n2-ge now has 75 correct and 33 wrong rows (was 22 and 30).
- **n5-conjunctions**: the app's precheck accepts exactly two sentences for a point marked `two_sentences` in `content/sentences/points.json`, when the second opens with a target form (部屋は広いです。でも、少し暗いです。). Only n5-conjunctions has the flag; every other point still fails `multiple`, and a three-sentence answer or a second sentence that doesn't open with the conjunction fails too (tests in `tests/sentence.test.ts`). A single sentence that opens with the conjunction still passes, so E1's rows for this point stay valid. Its three in-app prompts now ask for both sentences. The 6 C6 answers were rewritten as natural pairs (one standalone それから listing kept). Rerunning 02 with the new precheck changes only this point's Tatoeba matches (2,770; still capped at 800).
- **C3 fill kept**: the first pass kept as correct only the always-kept rows (Kaeru, C6, parents of kept corruptions), and those already filled the correct quota, so nearly all of the 5,120 C3 correct sentences (written for the 111 points with few positives) were downsampled away. They are now always kept: 5,119 of 5,120 in the dataset, plus 30 C3 rows the reviewed grades relabel as correct.
- **Mix**: 129,983 rows, correct 48.6% (63,202), wrong 66,781 (junk 6,534). 56,497 wrong rows paired, every parent in the same split. Under 8 characters 35% correct. Train 116,980 / val 13,003; under 12 characters correct 43.4% in train, 44.7% in val.
- **Next**: unchanged. Train r5 and gate on validation and E1; if wrong recall falls, lower `min_bucket_correct_share` or the C3/C6 share first.

## 2026-12-11 — Train and ship r5-130m

- Trained on the **first-pass** r5 data (118,138 rows), rebuilt on the laptop: the rebuild gave a byte-identical dataset report. The second pass above (n2-ge fill, n5-conjunctions pairs, C3 fill; 129,983 rows) landed while r5 was training and is not in this model; it goes into r6. 130m, 4 epochs, seed 1, batch 16 × grad-accum 2 (about 11 min/epoch; batch 32 fits in 4.9 GB, use it next time). Best epoch balanced accuracy 97.6% on the new validation set.
- Calibration: temperature 2.146; accept = reject per level (no unsure band), N1 threshold 0.18 and N2 0.34.
- New validation set (same rows for both, PyTorch): r5 correct accepted 98.25%, wrong caught 96.72%, junk rejected 97.73%, release gate PASS. r4 on the same rows: 96.65% / 96.15%, gate FAIL (N2 wrong caught 88.3%).
- E1 learner set: r5 correct accepted 93.90% (gate PASS), wrong caught 84.72%; r4 85.27% / 83.77%. By level, r5 vs r4 correct accepted: N5 96.9 vs 75.4, N4 94.2 vs 79.3, N3 95.6 vs 88.0, N2 89.5 vs 94.1, N1 92.3 vs 94.9. Up to 10 characters 97.0 vs 81.8; 21+ characters 86.9 vs 93.3.
- Ship r5 (owner's decision). The cost: correct long N2/N1 sentences are rejected more often than with r4, and N2 is below 92% on E1 though the overall gate passes. E1 and C6 are both Claude-written, so E1 may flatter r5 somewhat.
- Next (r6): more long N2/N1 C6 sentences, an E1 gate per level instead of only overall, batch 32.
- Shipped 2026-12-11: macOS run 48877052317 passed parity (fp16-mixed selected, 265 MB, 99.95% same verdict, 100% same error type) and the Core ML release gate (correct accepted 98.27%, wrong caught 96.74%). Released as `grader-r5-130m` (pre-release, same asset layout as r4 plus the E1 report); `latest.json` on `grader-latest` now points at it.
- `minAppVersion` set to 1.2.0 by hand: `11_convert.py` copies `app.json`'s version (1.3.0, bumped that day), and an app older than `minAppVersion` won't download the model at all. r5 uses the same input format, native module and manifest fields as r4. Next time, pass the real minimum instead of relying on `app.json`.
