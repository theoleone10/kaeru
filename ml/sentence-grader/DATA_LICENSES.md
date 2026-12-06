# Data and tool licences

## Tatoeba (Japanese sentences)
- Source: https://downloads.tatoeba.org/exports/per_language/jpn/ (path checked 2026-12-04). Files used: `jpn_sentences_detailed.tsv.bz2`, `jpn_user_languages.tsv.bz2`.
- Licence: CC BY 2.0 FR (https://creativecommons.org/licenses/by/2.0/fr/). Some sentences are CC0 (`jpn_sentences_CC0.tsv.bz2`); this pipeline does not separate them, so treat every Tatoeba sentence as CC BY.
- Credit: "Tatoeba Project, https://tatoeba.org, contributors to the Japanese corpus." Sentence ids are kept in `data/positives.jsonl` (`t<id>#<point>`) so any row can be traced to its page.
- No Tatoeba text ships in the app. Downloaded files live in `data/raw/` (gitignored) with their URL, size and SHA-256 in `data/raw/MANIFEST.json`. They are treated as untrusted input: size-capped, only parsed as text.
- Open question for the release: whether a model trained on CC BY text needs attribution in the app's credits. Decide before P3 and record it in `DECISIONS.md`.

## Kaeru examples
Written for Kaeru; same licence as the app.

## AI-written sentences (C3, C4)
Generated in Claude Code sessions; see `DECISIONS.md` (2026-12-01) for the terms decision. From C3 chunk 36 on (the last 42 points, plus later fill sentences), Gemini wrote them through the Antigravity CLI; see `DECISIONS.md` (2026-12-05). Google's terms on training models with Gemini output were not checked.

## Learner-error and acceptability datasets (checked 2026-12-05, not used)
Kaeru is a paid app and the grader ships inside it, so a dataset must allow commercial use and a model shipped in a product. Gemini did the research; Claude checked the Lang-8 and JCoLA rows against the official pages. The other rows are Gemini's findings only.

| Dataset | Licence | Usable? |
|---|---|---|
| NAIST Lang-8 Learner Corpora (and Lang-8-derived Japanese error-correction data) | Custom. The official page says: "Requests for research or commercial use of the corpora … are now handled directly by Lang-8. Please use the Lang-8 enquiry form." https://sites.google.com/site/naistlang8corpora/ | Only with Lang-8's permission. The best fit (real learner errors with native corrections), so worth an enquiry for v2 |
| TEC-JL | No licence file; built from Lang-8. https://github.com/koyama-aomi/TEC-JL | No |
| I-JAS (NINJAL) | NINJAL Chunagon terms; AI and machine-learning use is sent to the paid edition. https://chunagon.ninjal.ac.jp/ | Only with a paid agreement |
| JCoLA | CC BY-SA 4.0 (confirmed). Sentences come from published linguistics papers. https://github.com/osekilab/JCoLA | Risky: unsettled whether share-alike covers trained weights |
| JBLiMP | CC BY-SA 4.0. https://github.com/osekilab/JBLiMP | Risky, same reason |
| JWTD (Japanese Wikipedia typos) | CC BY-SA 3.0. https://nlp.ist.i.kyoto-u.ac.jp/EN/index.php?JWTD | Risky, and typos, not grammar errors |
| GitHub Typo Corpus (Japanese) | Each repository's own permissive licence. https://github.com/mhagiwara/github-typo-corpus | Allowed, but typo fixes in code comments, of little use |

Decision: none for v1. Real learner sentences come from Kaeru's own beta (spec 7.14).

## Tools (this folder)
| Tool | Licence |
|---|---|
| tsx | MIT |
| yaml | ISC |
| seek-bzip | MIT |
| TypeScript | Apache-2.0 |
| Python tools (fugashi, unidic-lite, ...) | listed in `requirements.txt` |
