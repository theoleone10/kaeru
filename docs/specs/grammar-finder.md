# Grammar Finder (on-device AI) — spec

Status: draft · Platform: iOS only · Needs the sentence checker from [sentence practice](./sentence-practice.md) · Owner: Kaeru

## 1. Summary

The learner pastes or shares a Japanese sentence from something they're reading or watching. Kaeru lists the grammar points from its curriculum that the sentence uses, and highlights where each one appears:

> 雨が降っている**ので**、出かける**わけにはいかない**。
> - **〜ので** · N5 · "because" · Learned ✓
> - **〜わけにはいかない** · N3 · "can't afford to" · Not learned yet → *Learn this now*

Each row opens the point's screen (`grammar/[id]`), which already has "Learn this now" and "Your progress". This links the Immerse step back to grammar: what you read leads you to the lesson for it.

How it works:
1. **Split and clean** the pasted text into sentences (TypeScript).
2. **Shortlist** the points whose `target_forms` appear in each sentence. These are the same regexes the prechecks use (TypeScript, instant).
3. **Score** each shortlisted point with the sentence checker: "does this sentence use *this* point?" (Core ML, on the phone).
4. **Show** the points above a finder threshold, in the order they appear in the sentence.

Nothing is generated. Every result is one of Kaeru's 421 reviewed points, and the pasted text never leaves the phone.

### Goals
- Get the learner from real Japanese to the right lesson in one tap.
- **Precision before recall.** Showing a point the sentence doesn't use teaches something wrong; missing one costs little.
  - Of the points shown, **at least 90% are really used** in the sentence (precision).
  - Of the Kaeru points a sentence really uses, **at least 70% are shown** (recall).
- Results for one sentence of up to 40 characters in **under 2 seconds** on an iPhone 13-class device, with rows appearing as they're scored.
- **One sentence at a time** in v1. Pasting several shows them as a list to pick from (§4.2).
- Free, offline and private, the same as sentence practice.

### Non-goals (v1)
- Translating, glossing vocabulary or explaining the whole sentence.
- Grammar outside Kaeru's 421 points.
- Android, web and Expo Go (the same as sentence practice).
- Storing what was pasted. v1 keeps nothing, so there's no backup or sync change (§7.3 covers saving later).
- A native Share Extension (§3.4 explains why it comes later).

---

## 2. Facts this spec relies on (checked 2026-12-08 on `dev` @ 997e3f7)

| Fact | Source |
|---|---|
| The checker's input is `[level] title：meaning<SEP>sentence`. It returns one `pLogit` (correct or not) and `errLogits` (error type) | `graderInputText` in `src/sentence/tokenizer.ts`; `calibrate` in `src/sentence/grader.ts` |
| Because the point is part of the input, **any sentence can be scored against any point**. The finder relies on this | same |
| The native module takes one input at a time with a fixed length of 192 tokens; there's no batch call | `modules/kaeru-grader/ios/KaeruGraderModule.swift` (`seqLen = 192`, shape `[1, 192]`) |
| `modelGrader.grade` runs `precheck` first, which rejects `copied` (near-copies of a Kaeru example) and `multiple` (more than one sentence). Both are wrong for the finder, since pasted text often *is* an example, or several sentences | `src/sentence/grader.ts`, `src/sentence/precheck.ts` |
| Shortlist size, measured over Kaeru's 2,106 example sentences: **median 19 points per sentence, p90 29, max 45**. Some points' forms match about half of all sentences (`n5-toki` 1,110, `n4-transitive-intransitive` 1,074, `n5-adverbs-ku-ni` 1,048) | one-off script over `content/sentences/points.json` |
| Points share surface forms: `n5-de-place`, `n5-de-means` and `n5-de-total` all match the same 810 example sentences | same |
| **How the training's correct sentences were made:** every Tatoeba sentence was labelled *correct* for **every** point whose `target_forms` it matched (D2.3), capped at 400 per point | `docs/specs/sentence-practice.md` §7.4 D2 |
| r4 (`r4-130m`, released) on its validation set: 98.2% correct accepted, 97.4% wrong caught. Accept and reject thresholds are equal (0.4636), so there's no "unsure" band in practice | `ml/sentence-grader/reports/eval-r4-130m-torch.md` |
| The r4 download is 265 MB (mixed precision) | commit 5c7eca4 |
| Expo Router already turns `kaeru://timer/...` links into routes (`src/app/timer/[action].tsx`), so `kaeru://finder?text=…` can open `src/app/finder.tsx` the same way | `app.json` `scheme: "kaeru"`, `src/app/timer/[action].tsx` |
| The Grammar tab already has a search box (`TextInput`, title/structure and meaning search) | `src/app/(tabs)/grammar.tsx` |
| The iOS Share Extension memory limit (about 120 MB) is below the size of the model | Apple's guidance on app extensions; **confirm before §7.1** |
| On-device latency of one `predict` call hasn't been written down anywhere in the repo. The sentence-practice target was under 300 ms | `docs/specs/sentence-practice.md` §1 Goals |

---

## 3. The main risk: the model was taught that "the form appears" means "correct"

Because of D2.3, a Tatoeba sentence that uses で for a *place* was also a positive example for `n5-de-means` and `n5-de-total`, unless the 400 cap left it out. The same goes for every group of points that share a form. The C3 `meaning` negatives (6 per point, written by Claude in the style of a learner) push the other way, but they're few and they aren't native sentences.

So when you ask the model "does this sentence use `n5-de-means`?", it will probably say yes for any fluent sentence that contains で. That's fine for grading a learner's sentence in a で-means lesson (the learner was asked to use it), but it's exactly the finder's question. **The finder can't ship on r4 until this has been measured** (§5.1), and it will probably need a retrained model (§5.2).

This is also a hidden weakness in sentence practice: a learner in the で-means lesson who writes a sentence with place-で is likely marked correct. Fixing it for the finder fixes it there too.

---

## 4. User experience

### 4.1 Where it opens from
1. **Grammar tab header:** a search-style button, **Find grammar in a sentence**, next to the existing search.
2. **Grammar tab search:** when the query has at least 6 Japanese characters and matches no point titles, the empty result shows a row, **Find grammar in "雨が降っているので…" →**, that opens the finder with the text filled in.
3. **Link:** `kaeru://finder?text=<url-encoded>` opens the finder with the text (replacing any text already on the screen) and runs it once the model is ready. If a run is in progress, it's cancelled (§6.2). With iOS Shortcuts, *Receive text from Share Sheet → Open URL* puts Kaeru on the Share Sheet of any app without a native extension. Add a copyable recipe to `track/shortcuts.tsx` (rename its heading to cover more than the timer) or to a new `settings/` subpage.

### 4.2 The finder screen (`src/app/finder.tsx`)
- A multi-line text box with a **Paste** button, and **Find** (primary). Romaji isn't converted here: the text is meant to be pasted Japanese.
- **One sentence per run.** If the text splits into several sentences (§6.2), they're listed and the learner taps the one to check; the first is checked straight away. Parts that can't be checked stay in the list, greyed, with the reason: "Too long (over 80 characters)", "Mostly not Japanese", "Too short". They're never dropped silently, so "nothing found" always means the model found nothing.
- **Results:**
  - The sentence as it was checked (after `normalizeSentence`, so the spans line up).
  - A row per found point, in the order its span appears: title, meaning, level chip, and the learner's status for that point: **New**, **Learning**, **Learned ✓**, **Mastered ★**. Tapping a row opens `grammar/[id]`.
  - **Highlighting:** pressing and holding a row (or the first row by default) highlights that point's span in the sentence. One span is highlighted at a time, so overlapping spans (〜ので and 〜の) and points that match more than once never need overlapping underlines.
  - Rows appear as each point is scored. A small "Checking 7 of 19…" shows while the rest are scored.
- **Points that overlap** (such as 〜ので and 〜の): show both, longest span first. Don't hide one.
- **One threshold.** A point is shown if it's at or above the finder's accept threshold, and not at all otherwise. There's no "possible matches" section in v1: §1 puts precision first.
- **Nothing found:** "No Kaeru grammar points found here. Kaeru covers 421 JLPT points, so this may use vocabulary or grammar outside them."
- **Feedback:** the row's ⋯ menu offers **Not in this sentence**. It's stored in sentence practice's local "Report a wrong result" list (`src/sentence/beta.ts`, `addReport`), with a new optional `source: 'finder'` field on `GraderReport`. Nothing is sent anywhere.

### 4.3 When the model isn't ready
The finder needs the same checker as sentence practice; it uses `ensureModelLoaded` and `useModelState` from `src/sentence/model.ts`.
- **Not downloaded:** the screen shows the download banner and button from sentence practice §3.5.
- **Downloading or loading:** Find is disabled, with "Getting ready… 43%".
- **Load failed or no native module:** the entry points from §4.1 are hidden, and a `kaeru://finder` link shows "Grammar finder isn't available on this device."
- **The model is loaded but its manifest has no `finder` block (§5.3):** the same as "load failed".
- The shortlist on its own is never shown as results: with a median of 19 candidates, most would be wrong.

### 4.4 Settings
Sentence practice's switch currently controls whether the checker is downloaded and loaded. **Open question for the owner (§9.1):** does the finder follow that switch, or does the Settings section become **Sentence checker (beta)** with two switches (Sentence practice, Grammar finder) sharing one download?

---

## 5. Model work

### 5.1 F0: measure r4 (gate)
Build a **finder gold set** and score r4 against it before any UI work ships.

1. **Sentences:** 500 native Tatoeba sentences, 100 per JLPT level band, taken from the D2 filtered pool but **excluding every sentence used in any training or validation split**. Add 100 sentences from other sources (NHK Easy-style news, dialogue) to test text that doesn't look like Tatoeba, if their licence allows a local eval set that isn't redistributed.
2. **Candidates:** the app's shortlist (§6.2) for each sentence, so about 10,000 (sentence, point) pairs.
3. **Labels:** for each pair, an LLM labels `used | not_used | unsure` with a ≤15-word reason. The owner spot-checks a random 5% and a random 10 pairs from each shared-form group (the で, に, の, から, と families). Format and folder follow §7.5.1 of the sentence-practice spec (`data/claude/F0/<batch>.jsonl`).
4. **Shortlist recall:** for 100 of the sentences, the labeler also lists every Kaeru point the sentence uses, picked from the whole list rather than the shortlist. Points it names that the shortlist missed show `target_forms` gaps (inflections, kana or kanji spellings). Recall in §1 is measured against this list, not against the shortlist alone.
5. **Points to leave out:** some points are true of nearly every sentence and say nothing useful as a finder result (`n5-dictionary-form`, `n4-transitive-intransitive`, `n5-adverbs-ku-ni`, `n5-noun-modifying`, and others that the labels show at over 40% `used`, or where labelers disagree). List them as `"finder": false` in `points.json`; the shortlist skips them.
6. **Split:** split the gold set by sentence into a **calibration half** and a **test half**. Thresholds are picked only on the calibration half, and the gate is judged only on the test half.
7. **Score:** run r4 (PyTorch) on all pairs. Report precision and recall overall, per level and **per shared-form group**, plus the chosen threshold. Write it to `reports/finder-eval-r4.md`.

**Gate:** if r4, at the threshold picked on the calibration half, reaches 90% precision and 70% recall on the test half, ship the finder on r4 (§5.3) and skip §5.2. Otherwise do §5.2. A shared-form group that fails on its own while the overall numbers pass can be left out (`"finder": false`) instead of retraining.

### 5.2 F2: retrain with sense labels (r5), if F0 fails
1. **Relabel D2 matches for the points that failed.** Nearly every sentence matches several points (median 19), so labeling every multi-match positive would mean nearly the whole pool. Instead, label only the positives of the points whose F0 precision was under 90%: for each of those positives, an LLM says whether the sentence really uses that point. These are the same labels as in §5.1, run on the training pool.
   - A point labelled `used` stays a positive.
   - A point labelled `not_used` becomes a negative with `error_type: lookalike` (or `meaning` when no point in its group was used).
   - Pairs labelled `unsure` are dropped.
2. **Keep the dataset balanced:** cap the sense negatives at 30% of wrong rows per point (the same as `max_error_type_share`) so the lesson grader doesn't start rejecting fluent sentences.
3. **Retrain** with the unchanged §7.8–7.11 pipeline. Pass **both** gates: the existing release gate in `13_evaluate.py` (lesson grading must not get worse) and the finder gold-set gate from §5.1 (which needs a new `16_eval_finder.py`).
4. **Terms:** `DECISIONS.md` notes that Google's terms on training with Gemini output weren't checked. Check whichever labeler's terms apply before step 1, and log it in `DECISIONS.md`.

Rough size: at most 400 positives per failing point. If F0 finds 40 failing points, that's about 16k labels. Get the real count from F0 before choosing a labeler.

**Note on what the model learns:** the sense negatives are fluent native sentences labelled wrong for a point. That's a different kind of wrong from the learner-error negatives the model has seen so far. The 30% cap and the unchanged lesson-grading gate are there so this doesn't make the grader reject fluent learner sentences.

### 5.3 Finder thresholds in the manifest
Add an optional `finder` block, the same shape as `thresholds`, to the model manifest (`latest.json` / the version manifest parsed in `src/sentence/modelPure.ts`):

```json
"finder": { "accept": 0.82 }
```

- It's separate from the grading thresholds: the finder needs higher precision than the grader.
- There's **one global threshold** in v1. At 100 sentences per level the gold set is too small to fit a threshold per level; add `per_level` later if the set grows.
- Pick it on the gold set's calibration half (§5.1.6), applied to the model's temperature-scaled `p`.
- **Delivery:** check in F1 whether `checkForModelUpdate` re-reads the manifest when only the manifest changed. If adding `finder` to r4's manifest would force a 265 MB re-download, publish the threshold in a small `finder.json` on the `grader-latest` release instead, keyed by model version.
- **A manifest without `finder` turns the finder off** (§4.3, "not available"). That way an older model can never run the finder uncalibrated.

### 5.4 Latency
A median of 19 calls per sentence × the per-call latency has to fit in 2 seconds.
1. **F0 measures** the time per `predict` on a real iPhone (ANE / GPU / CPU, as picked by `computeUnits`). Record it in `DECISIONS.md`.
2. If a median sentence takes over 2 s: add `predictBatch(inputIds[][], attentionMask[][])` to the native module, with **small fixed batch sizes** (`ct.EnumeratedShapes`, for example 1, 4 and 8) rather than a free batch range. A free range often makes Core ML leave the Neural Engine and raises peak memory. Check that the ANE is still used, measure peak memory on the oldest supported iPhone, and run parity again (`12_parity.py`). Scoring in micro-batches keeps rows appearing as they're scored.
3. Do these whatever the latency: score candidates in order of span position so rows appear top-down, and keep a per-session `Map<pointId+sentence, p>` cache so re-running unchanged text is instant.

---

## 6. App changes in detail

### 6.1 `src/sentence/precheck.ts`
- Add `matchTargets(id, text): { start: number; end: number }[]`, which returns **every** match's span, using the consuming form of the patterns (lookaheads turned into groups, the way `stripPatterns` does, so `さえ(?=…ば)` spans from さえ to ば). Offsets are into the normalized text, which is what the screen shows. `usesTarget` becomes `matchTargets(...).length > 0`.
- When a point matches more than once (two で's), the model scores the sentence once per point, not once per match, so the screen can't tell which で it found. v1 highlights the first match and says "and 1 more" when there are others. Scoring each match separately (by marking it in the input) would need model work and is left for later.

### 6.2 `src/finder/` (new)
| File | What | Pure? |
|---|---|---|
| `split.ts` | `splitSentences(text)`: `normalizeSentence`, strip furigana in parentheses (`雨(あめ)`, `雨（あめ）`) and URLs, then split on `。！？!?` and line breaks. Don't split inside 「」 or 『』, and keep a closing 」 with its sentence. Returns every part with `{ text, problem: null \| 'too_short' \| 'too_long' \| 'not_japanese' }` (the same tests as `precheck`), so the screen can show why a part can't be checked | yes |
| `shortlist.ts` | `shortlist(sentence): { pointId, spans }[]` over every point in `points.json` except those with `"finder": false`, sorted by first span | yes |
| `results.ts` | `found(scored, threshold)`: keep scores at or above the threshold, order by span (longest first on ties) | yes |
| `find.ts` | `findGrammar(sentence, { onRow, signal })`: shortlist → score each candidate (cache, §5.4), calling `onRow` as each result is ready. It checks the `AbortSignal` between calls, so editing the text, pressing Find again, leaving the screen or a new `kaeru://finder` link stops it without stale rows. The screen also drops rows whose run id isn't the current one | no |

### 6.3 `src/sentence/grader.ts`
- Add `scorePoint(pointId, sentence): Promise<{ p: number; errorType: string | null }>`: the model part of `modelGrader.grade` **without** `precheck` (§2). `modelGrader.grade` calls it after its prechecks, so both share one code path.
- The dev grader gets a `scorePoint` that returns `p = 1` for every shortlisted point, so the UI can be built in Expo Go. It shows everything, which is fine for layout work.

### 6.4 Screens
- `src/app/finder.tsx` (new). Register it in `src/app/_layout.tsx` (pushed, title "Grammar finder"). It reads `text` from the route params for `kaeru://finder?text=` (§4.1). A new link while the screen is open replaces the params; the screen watches them, cancels the current run and starts again. Text from a link that arrives before the model is ready is kept and run once the model is ready.
- `src/app/(tabs)/grammar.tsx`: the header button, and the search-empty row from §4.1.
- `src/app/track/shortcuts.tsx` (or a new settings subpage): the Share Sheet shortcut recipe.
- `src/app/settings/sentence.tsx`: whatever §9.1 decides.

### 6.5 Native (only if §5.4 step 2 is needed)
- `modules/kaeru-grader/ios/KaeruGraderModule.swift` and `index.ts`: `predictBatch`.
- `ml/sentence-grader/scripts/11_convert.py`: a flexible batch dimension. `12_parity.py`: run parity at batch 1 and batch 16.

### 6.6 ML (`ml/sentence-grader/`)
- `scripts/15_finder_gold.ts`: builds the candidate pairs from §5.1 using the app's own `shortlist.ts` (import it, the same way D2 imports `precheck.ts`).
- `scripts/16_eval_finder.py`: threshold picked on the calibration half, precision and recall on the test half per level and per group, shortlist recall (§5.1.4), `reports/finder-eval-<run>.md`.
- `content/sentences/points.schema.json` and `points.json`: an optional `"finder": false` (§5.1.5).
- `scripts/02_positives.ts` + a new `02b_sense_labels.ts` (only for §5.2).
- `config/pipeline.yaml`: a `finder:` section (gold-set size, seed, target precision and recall).

---

## 7. Data, privacy and later work

### 7.1 Later: App Intent and Share Extension
- **App Intent** "Find Grammar in Kaeru" (text parameter, `openAppWhenRun = true`) in `plugins/app-intents/`. It shows up in Shortcuts and Spotlight without the user building the recipe from §4.1. It's small, and it reuses the existing plugin.
- **Share Extension:** the model doesn't fit an extension's memory limit (§2), so an extension could only pass the text to the app with `kaeru://finder`. Since the App Intent already gets close to that, build it only if users ask.

### 7.2 Later: tag Anki cards
Run `findGrammar` over the sentence field of imported cards, in the background in batches, and show "Seen in your decks: 12 cards" on `grammar/[id]`. This needs a field picker per note type and a cache table, so it has its own backup and sync work (§7.3).

### 7.3 Later: saving found sentences
"Save to 〜ので" would store a found sentence as a personal example on the point's screen. That's user progress, so the CLAUDE.md rules apply: a new table, backup v7, `sync_state` bump triggers in a new migration, and `backupCounts`. Not in v1.

### 7.4 Privacy
The text is scored on the phone and kept only in screen state. Pasting from Shortcuts uses a URL that stays on the device. Update `src/legal/privacy.tsx` with a line about the finder (nothing is collected) when it ships.

---

## 8. Testing

- `tests/finder.test.ts`:
  - `splitSentences`: punctuation, 「」 containing 。, line breaks, furigana in parentheses, URLs, and each `problem` reason.
  - `shortlist`: spans for lookahead patterns (`さえ(?=…ば)`), several matches of one point, `"finder": false` points skipped, and every Kaeru example shortlists its own point unless that point is left out.
  - `found`: the threshold, span ordering, and overlap ordering.
  - `findGrammar`: aborting stops scoring and emits no more rows (with a fake grader).
  - Link parsing: `kaeru://finder?text=` with encoded Japanese, empty text, and text over the limit.
- `tests/sentence.test.ts`: `matchTargets` agrees with the old `usesTarget` on every example, and a manifest without `finder` turns the finder off.
- **Gold-set regression:** `16_eval_finder.py` runs in the model release gate (§5.2.3), so a model can't ship if it makes the finder worse.
- **Device:** latency and peak memory on the oldest supported iPhone, measured with 1, 19 and 45 candidates.
- Time zones aren't involved (nothing is stored or dated), but `npm run test:zones` must still pass.

---

## 9. Owner decisions and open questions

1. **Settings (§4.4):** should the finder follow the Sentence practice switch, or should the section become "Sentence checker" with a switch for each feature?
2. **Targets (§1):** are 90% precision and 70% recall the right bar? Should points above the learner's current level (for example N1 points for an N5 learner) be shown like the others, or after them under a "Further ahead" heading?
3. **Labeler for F0/F2:** the Claude subscription, the API or Gemini, and the terms check (§5.2.4).
4. **Gold-set sources beyond Tatoeba (§5.1.1):** which ones, and their licences.
5. **Is it a beta?** Ship with a BETA pill like sentence practice, or only after F0/F2 pass with margin?

## 10. Milestones

| | What | Done when |
|---|---|---|
| **F0** | Gold set, r4 eval, iPhone latency (§5.1, §5.4.1) | `reports/finder-eval-r4.md` and a latency entry in `DECISIONS.md`; gate decided |
| **F1** | App: `src/finder/`, `matchTargets`, `scorePoint`, the manifest delivery check (§5.3), the screen, the entry points, the link, tests (§6.1–6.4, §8). Can run in parallel with F0 on the dev grader | `npm test`, `typecheck` and `lint` pass; the screen works in a dev build |
| **F2** | Only if F0 fails: sense labels, r5, both gates (§5.2) | r5 published with a `finder` block in its manifest |
| **F3** | Batch predict, only if F0 latency needs it (§5.4.2) | median sentence under 2 s on device |
| **F4** | Ship: finder thresholds in the live manifest, privacy line, Shortcuts recipe | TestFlight build with the finder on |
| Later | App Intent, Anki tagging, saving sentences (§7) | — |
