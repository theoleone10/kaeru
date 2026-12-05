# Brief for a parallel C3 agent

Follow `ml/sentence-grader/prompts/C3-judgment.md` exactly, for the point ids your task names (not "the next ids" from the queue).

- Other agents are working on other ids in parallel: touch only your own ids' files, and always validate with `npm --prefix ml/sentence-grader run validate -- --only <your ids comma-separated>`.
- If an output file for one of your ids already exists, keep its valid lines and append only what the validator reports as short.
- Some ids need extra correct sentences (the fill step). Correct sentences must be natural Japanese a native would write; when unsure, write a simpler one.
- Never open anything with "gold" in its name. Do not commit. Write files with the Write tool.
- Labels are training data: when a label is a coin flip, drop the sentence and write another. A native must reject a wrong sentence without hesitation.
- For `meaning`, the error must come from misusing THIS grammar point (its meaning, nuance or the comparisons on its card), not from a plain logical contradiction elsewhere in the sentence.
- Each `text` is a single sentence of at most 30 characters, not reusing a lesson example's wording.
- Finish when every id reports `done`, then report one short line per id (done or not, and why).
