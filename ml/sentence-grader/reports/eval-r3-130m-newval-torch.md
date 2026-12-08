# Evaluation `r3-130m-newval` (PyTorch (fp32))

- Run: `r3-130m` (`130m`, `sbintuitions/modernbert-ja-130m`)
- Validation rows: 8849 (correct 3535, wrong 5314)
- Junk eval rows: 1500 (`C:\Users\theoh\coding\kaeru\ml\sentence-grader\data\junk_eval.jsonl`)
- Temperature: `2.3115`; global thresholds: accept `0.4903`, reject `0.4903`

## Overall

| metric | value |
|---|---|
| correct accepted | 98.59% |
| wrong caught | 95.82% |
| unsure | 0.00% |
| right error type when caught | 98.13% |
| junk rejected | 97.00% |

## Confusion matrix

| label \ verdict | accept | unsure | reject | total |
|---|---|---|---|---|
| correct | 3485 | 0 | 50 | 3535 |
| wrong | 222 | 0 | 5092 | 5314 |
| total | 3707 | 0 | 5142 | 8849 |

## Per-level

| level | n | correct | wrong | correct accepted | wrong caught | unsure | right error type | thresholds |
|---|---|---|---|---|---|---|---|---|
| N5 | 2815 | 832 | 1983 | 98.44% | 95.31% | 0.00% | 97.57% | per-level |
| N4 | 2458 | 850 | 1608 | 98.47% | 97.76% | 0.00% | 99.55% | per-level |
| N3 | 1782 | 740 | 1042 | 98.92% | 98.27% | 0.00% | 98.63% | per-level |
| N2 | 966 | 613 | 353 | 98.21% | 93.20% | 0.00% | 98.48% | per-level |
| N1 | 828 | 500 | 328 | 99.00% | 84.45% | 0.00% | 91.70% | per-level |

## Per-source

| source | n | correct | wrong | correct accepted | wrong caught | unsure | right error type |
|---|---|---|---|---|---|---|---|
| claude | 1324 | 494 | 830 | 98.18% | 79.76% | 0.00% | 87.76% |
| junk | 669 | 0 | 669 | n/a | 98.51% | 0.00% | 99.54% |
| kaeru | 261 | 141 | 120 | 97.87% | 94.17% | 0.00% | 99.12% |
| tatoeba | 6595 | 2900 | 3695 | 98.69% | 99.00% | 0.00% | 99.73% |

## 50 worst false-rejects

| # | row | level | source | p |
|---|---|---|---|---|
| 1 | 1099 | N5 | claude | 0.0106 |
| 2 | 3287 | N4 | tatoeba | 0.0188 |
| 3 | 719 | N2 | claude | 0.0191 |
| 4 | 8171 | N5 | tatoeba | 0.0213 |
| 5 | 4732 | N5 | tatoeba | 0.0238 |
| 6 | 3970 | N4 | tatoeba | 0.0251 |
| 7 | 5769 | N4 | tatoeba | 0.0256 |
| 8 | 2138 | N2 | kaeru | 0.0268 |
| 9 | 3309 | N5 | tatoeba | 0.0305 |
| 10 | 3223 | N5 | tatoeba | 0.0326 |
| 11 | 657 | N2 | claude | 0.0348 |
| 12 | 3100 | N3 | tatoeba | 0.0374 |
| 13 | 2529 | N2 | tatoeba | 0.0390 |
| 14 | 3108 | N4 | tatoeba | 0.0419 |
| 15 | 7046 | N2 | tatoeba | 0.0457 |
| 16 | 5215 | N4 | tatoeba | 0.0557 |
| 17 | 7646 | N5 | tatoeba | 0.0624 |
| 18 | 260 | N1 | claude | 0.0630 |
| 19 | 3234 | N5 | tatoeba | 0.0695 |
| 20 | 7568 | N4 | tatoeba | 0.0720 |
| 21 | 6374 | N5 | tatoeba | 0.0741 |
| 22 | 5868 | N3 | tatoeba | 0.0742 |
| 23 | 428 | N1 | claude | 0.0849 |
| 24 | 877 | N3 | claude | 0.0908 |
| 25 | 5888 | N4 | tatoeba | 0.1083 |
| 26 | 7434 | N4 | tatoeba | 0.1158 |
| 27 | 5213 | N2 | tatoeba | 0.1175 |
| 28 | 2842 | N3 | tatoeba | 0.1278 |
| 29 | 3269 | N4 | tatoeba | 0.1337 |
| 30 | 691 | N2 | claude | 0.1568 |
| 31 | 2197 | N4 | kaeru | 0.1835 |
| 32 | 5961 | N1 | tatoeba | 0.2052 |
| 33 | 545 | N2 | claude | 0.2277 |
| 34 | 3093 | N3 | tatoeba | 0.2345 |
| 35 | 3588 | N3 | tatoeba | 0.2463 |
| 36 | 8111 | N4 | tatoeba | 0.2898 |
| 37 | 7348 | N4 | tatoeba | 0.2958 |
| 38 | 2613 | N5 | tatoeba | 0.3287 |
| 39 | 7687 | N5 | tatoeba | 0.3404 |
| 40 | 7024 | N5 | tatoeba | 0.3429 |
| 41 | 8085 | N3 | tatoeba | 0.3518 |
| 42 | 7816 | N5 | tatoeba | 0.3769 |
| 43 | 2952 | N2 | tatoeba | 0.4149 |
| 44 | 6137 | N5 | tatoeba | 0.4343 |
| 45 | 364 | N1 | claude | 0.4417 |
| 46 | 8439 | N4 | tatoeba | 0.4578 |
| 47 | 6134 | N3 | tatoeba | 0.4816 |
| 48 | 2139 | N2 | kaeru | 0.5485 |
| 49 | 7971 | N2 | tatoeba | 0.5533 |
| 50 | 8372 | N1 | tatoeba | 0.6613 |

## Junk evaluation

Overall junk rejected (verdict != accept): **97.00%** (n=1500, reject=1455, unsure=0, accept=45).

### Junk by type

| junk_type | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| bare | 214 | 99.53% | 213 | 0 | 1 |
| kana_pad | 214 | 98.13% | 210 | 0 | 4 |
| lesson_kana | 214 | 92.99% | 199 | 0 | 15 |
| repeat | 215 | 93.49% | 201 | 0 | 14 |
| salad | 215 | 98.60% | 212 | 0 | 3 |
| shuffle | 214 | 99.53% | 213 | 0 | 1 |
| truncate | 214 | 96.73% | 207 | 0 | 7 |

### Junk by level

| level | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| N5 | 404 | 98.02% | 396 | 0 | 8 |
| N4 | 409 | 96.58% | 395 | 0 | 14 |
| N3 | 328 | 97.87% | 321 | 0 | 7 |
| N2 | 246 | 94.72% | 233 | 0 | 13 |
| N1 | 113 | 97.35% | 110 | 0 | 3 |

## Release gate

| check | result | value |
|---|---|---|
| correct accepted >= 92% | PASS | 98.59% |
| wrong caught >= 85% | PASS | 95.82% |
| unsure <= 12% | PASS | 0.00% |
| right error type when caught >= 70% | PASS | 98.13% |
| N5 correct accepted >= overall - 5pp | PASS | 98.44% (overall 98.59%) |
| N5 wrong caught >= overall - 5pp | PASS | 95.31% (overall 95.82%) |
| N4 correct accepted >= overall - 5pp | PASS | 98.47% (overall 98.59%) |
| N4 wrong caught >= overall - 5pp | PASS | 97.76% (overall 95.82%) |
| N3 correct accepted >= overall - 5pp | PASS | 98.92% (overall 98.59%) |
| N3 wrong caught >= overall - 5pp | PASS | 98.27% (overall 95.82%) |
| N2 correct accepted >= overall - 5pp | PASS | 98.21% (overall 98.59%) |
| N2 wrong caught >= overall - 5pp | PASS | 93.20% (overall 95.82%) |
| N1 correct accepted >= overall - 6pp | PASS | 99.00% (overall 98.59%) |
| N1 wrong caught >= overall - 6pp | FAIL | 84.45% (overall 95.82%) |
| junk rejected >= 95% | PASS | 97.00% |

Release gate: FAIL
