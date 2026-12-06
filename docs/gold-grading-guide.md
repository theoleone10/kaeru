# Gold set grading guide

How to get the gold test set (spec §7.7) graded by a native speaker. The scripts are `npm run gold:sheet` and `npm run gold:import` in `ml/sentence-grader/`.

## Finding a grader

- A **native** Japanese speaker, ideally someone with experience teaching Japanese (Fiverr, Upwork, iTalki).
- Ask them **not to use AI tools or translators**. If they do, the gold set measures that AI instead of a person.
- Start with a **paid trial of about 50 rows**. Import it: `gold:import` prints how often the grader agreed with the pipeline's labels. Very low agreement, or a suspiciously perfect one, is a warning sign.
- The spec estimates about 15 hours for all 2,000 sentences (about 11 for the 1,500 pipeline rows). Splitting the work between two graders is fine.

## Sharing the sheet

1. In Google Drive: New → File upload → `ml/sentence-grader/out/gold-sheet.csv`, then open it as a Google Sheet.
2. Optional: add dropdowns (Data → Data validation) for `verdict` (correct, incorrect) and `error_type` (the eight types below).
3. Share it with edit access.
4. When it's done: File → Download → CSV, then `npm run gold:import -- <file>.csv`. Rows to look at again go to `out/gold-recheck.csv`. Have a copy of that sheet graded and import the copy.

Keep `data/gold.jsonl` and `out/gold-sheet*-key.jsonl` backed up outside git (`private/gold-backup/`): without the key, a graded sheet can't be imported.

## Instructions for the grader

> You'll grade 1,500 short Japanese sentences written to practise one grammar point each. Each row shows the grammar point (`point`), what it means (`meaning`), and a `sentence`. Please don't edit the sentence, the id, or any other column. Please don't use AI tools or translators: I need a native speaker's judgment.
>
> For each row, fill in:
>
> **verdict**: `correct` if a native speaker would accept this sentence as a correct use of the grammar point; otherwise `incorrect`.
>
> **error_type**: only when incorrect; leave it empty when correct. Pick the main problem:
> - `connection`: wrong form of the word before or after the grammar point (e.g. 食べるながら instead of 食べながら)
> - `particle`: a particle in the grammar point's pattern is wrong
> - `lookalike`: a similar grammar point was used where this one was needed, or the wrong keigo (e.g. humble instead of honorific)
> - `register`: a formality clash (e.g. casual speech mixed into a です/ます sentence)
> - `meaning`: grammatical, but the grammar point doesn't fit what the sentence is saying
> - `unnatural`: grammatical, but no native speaker would say it
> - `ungrammatical`: something else in the sentence is grammatically wrong
> - `missing_target`: the sentence doesn't actually use the grammar point
>
> **natural**: how natural the sentence sounds, from 1 to 3: 1 = unnatural, 2 = OK but slightly odd, 3 = completely natural.
>
> **comment**: optional. If you're unsure about a row, write "?" or say why; those rows get a second look. Short notes on why something is wrong are welcome.
