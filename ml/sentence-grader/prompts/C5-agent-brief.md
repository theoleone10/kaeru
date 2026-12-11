# Brief for a parallel C5 agent (Claude instead of Gemini)

C5 was written by Gemini until its quota ran out (see `DECISIONS.md`, 2026-12-08). The remaining points are written by Claude agents with the same prompt and the same validator.

For each point id your task names:

1. Read `ml/sentence-grader/queue/C5/<point_id>.md`. It is the full C5 prompt (`prompts/C5-learner-errors.md`) filled with that point's card and its 6 source sentences. Follow it exactly, with two differences: you may use tools, and instead of printing the JSON lines you write them to `ml/sentence-grader/data/claude/C5/<point_id>.jsonl` with the Write tool (one JSON object per line, nothing else in the file).
2. Run `npm --prefix ml/sentence-grader run validate -- --task C5 --only <your ids comma-separated>`. The validator removes bad lines from the file and says why (`data/claude/rejects.jsonl`). Replace rejected lines with new ones when the source allows, and rerun until every id is clean.
3. Re-read each file once as a strict native-speaker reviewer. Every line must be clearly wrong to a native ear, wrong for the reason its `error_type` and `note` give, and not acceptable under any other reading or in casual speech. Delete anything doubtful. Fewer, sure rows beat more, shaky ones.

Rules on top of the prompt:

- Other agents are working on other ids in parallel. Touch only your own ids' files, and always pass `--only` to the validator.
- If a source sentence is itself odd or unnatural Japanese, skip it rather than edit it.
- Aim for 8 to 12 rows per point, from at least 4 sources, with at least 3 `error_type`s. `meaning` and `lookalike` are the most useful for the grader; use them wherever the point allows a clear case. Never `connection`.
- Keep the edit small and learner-like: the wrong sentence should read as the source with one learner mistake in it, not a rewrite.
- `source_text` is copied verbatim from the source list.
- Don't read `data/train.jsonl`, `data/val.jsonl` or `eval/learner/` for ideas.
- Don't run git commands and don't edit any other file.
- Finish with one short line per id: rows kept, and anything you skipped and why.
