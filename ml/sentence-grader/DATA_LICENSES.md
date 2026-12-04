# Data and tool licences

## Tatoeba (Japanese sentences)
- Source: https://downloads.tatoeba.org/exports/per_language/jpn/ (path checked 2026-12-04). Files used: `jpn_sentences_detailed.tsv.bz2`, `jpn_user_languages.tsv.bz2`, `jpn-eng_links.tsv.bz2`.
- Licence: CC BY 2.0 FR (https://creativecommons.org/licenses/by/2.0/fr/). Some sentences are CC0 (`jpn_sentences_CC0.tsv.bz2`); this pipeline does not separate them, so treat every Tatoeba sentence as CC BY.
- Credit: "Tatoeba Project, https://tatoeba.org, contributors to the Japanese corpus." Sentence ids are kept in `data/positives.jsonl` (`t<id>#<point>`) so any row can be traced to its page.
- No Tatoeba text ships in the app. Downloaded files live in `data/raw/` (gitignored) with their URL, size and SHA-256 in `data/raw/MANIFEST.json`. They are treated as untrusted input: size-capped, only parsed as text.
- Open question for the release: whether a model trained on CC BY text needs attribution in the app's credits. Decide before P3 and record it in `DECISIONS.md`.

## Kaeru examples
Written for Kaeru; same licence as the app.

## Claude-written sentences (C3, C4)
Generated in Claude Code sessions; see `DECISIONS.md` (2026-12-01) for the terms decision.

## Tools (this folder)
| Tool | Licence |
|---|---|
| tsx | MIT |
| yaml | ISC |
| seek-bzip | MIT |
| TypeScript | Apache-2.0 |
| Python tools (fugashi, unidic-lite, ...) | listed in `requirements.txt` |
