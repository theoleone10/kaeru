# Evaluation `r4-130m` (PyTorch (fp32))

- Run: `r4-130m` (`130m`, `sbintuitions/modernbert-ja-130m`)
- Validation rows: 8849 (correct 3535, wrong 5314)
- Junk eval rows: 1500 (`C:\Users\theoh\coding\kaeru\ml\sentence-grader\data\junk_eval.jsonl`)
- Temperature: `2.1436`; global thresholds: accept `0.4636`, reject `0.4636`

## Overall

| metric | value |
|---|---|
| correct accepted | 98.16% |
| wrong caught | 97.38% |
| unsure | 0.00% |
| right error type when caught | 98.42% |
| junk rejected | 97.07% |

## Confusion matrix

| label \ verdict | accept | unsure | reject | total |
|---|---|---|---|---|
| correct | 3470 | 0 | 65 | 3535 |
| wrong | 139 | 0 | 5175 | 5314 |
| total | 3609 | 0 | 5240 | 8849 |

## Per-level

| level | n | correct | wrong | correct accepted | wrong caught | unsure | right error type | thresholds |
|---|---|---|---|---|---|---|---|---|
| N5 | 2815 | 832 | 1983 | 98.08% | 97.48% | 0.00% | 98.71% | per-level |
| N4 | 2458 | 850 | 1608 | 98.71% | 98.82% | 0.00% | 99.06% | per-level |
| N3 | 1782 | 740 | 1042 | 99.32% | 98.08% | 0.00% | 98.83% | per-level |
| N2 | 966 | 613 | 353 | 98.21% | 93.77% | 0.00% | 97.89% | per-level |
| N1 | 828 | 500 | 328 | 95.60% | 91.46% | 0.00% | 92.33% | per-level |

## Per-source

| source | n | correct | wrong | correct accepted | wrong caught | unsure | right error type |
|---|---|---|---|---|---|---|---|
| claude | 1324 | 494 | 830 | 94.94% | 89.64% | 0.00% | 91.53% |
| junk | 669 | 0 | 669 | n/a | 98.65% | 0.00% | 99.09% |
| kaeru | 261 | 141 | 120 | 96.45% | 96.67% | 0.00% | 95.69% |
| tatoeba | 6595 | 2900 | 3695 | 98.79% | 98.92% | 0.00% | 99.78% |

## 50 worst false-rejects

| # | row | level | source | p |
|---|---|---|---|---|
| 1 | 3223 | N5 | tatoeba | 0.0048 |
| 2 | 3287 | N4 | tatoeba | 0.0060 |
| 3 | 7434 | N4 | tatoeba | 0.0061 |
| 4 | 1099 | N5 | claude | 0.0064 |
| 5 | 3100 | N3 | tatoeba | 0.0066 |
| 6 | 719 | N2 | claude | 0.0080 |
| 7 | 61 | N1 | claude | 0.0117 |
| 8 | 691 | N2 | claude | 0.0190 |
| 9 | 657 | N2 | claude | 0.0206 |
| 10 | 3588 | N3 | tatoeba | 0.0213 |
| 11 | 2010 | N1 | kaeru | 0.0325 |
| 12 | 3995 | N4 | tatoeba | 0.0381 |
| 13 | 8111 | N4 | tatoeba | 0.0397 |
| 14 | 7024 | N5 | tatoeba | 0.0516 |
| 15 | 2138 | N2 | kaeru | 0.0736 |
| 16 | 877 | N3 | claude | 0.0772 |
| 17 | 8171 | N5 | tatoeba | 0.0793 |
| 18 | 5229 | N1 | tatoeba | 0.0809 |
| 19 | 7568 | N4 | tatoeba | 0.0897 |
| 20 | 7348 | N4 | tatoeba | 0.0935 |
| 21 | 4249 | N5 | tatoeba | 0.1062 |
| 22 | 477 | N1 | claude | 0.1134 |
| 23 | 3093 | N3 | tatoeba | 0.1146 |
| 24 | 2334 | N5 | tatoeba | 0.1231 |
| 25 | 3124 | N4 | tatoeba | 0.1255 |
| 26 | 5213 | N2 | tatoeba | 0.1287 |
| 27 | 8259 | N4 | tatoeba | 0.1305 |
| 28 | 2252 | N5 | kaeru | 0.1552 |
| 29 | 4257 | N5 | tatoeba | 0.1652 |
| 30 | 6513 | N5 | tatoeba | 0.1659 |
| 31 | 6427 | N5 | tatoeba | 0.1764 |
| 32 | 5434 | N5 | tatoeba | 0.1808 |
| 33 | 3108 | N4 | tatoeba | 0.1856 |
| 34 | 2364 | N2 | tatoeba | 0.1942 |
| 35 | 260 | N1 | claude | 0.2092 |
| 36 | 3430 | N2 | tatoeba | 0.2151 |
| 37 | 839 | N3 | claude | 0.2232 |
| 38 | 6137 | N5 | tatoeba | 0.2374 |
| 39 | 55 | N1 | claude | 0.2474 |
| 40 | 413 | N1 | claude | 0.2486 |
| 41 | 3296 | N5 | tatoeba | 0.2564 |
| 42 | 2214 | N4 | kaeru | 0.2705 |
| 43 | 342 | N1 | claude | 0.2715 |
| 44 | 512 | N2 | claude | 0.2832 |
| 45 | 2238 | N5 | kaeru | 0.3136 |
| 46 | 3895 | N5 | tatoeba | 0.3373 |
| 47 | 5034 | N4 | tatoeba | 0.3554 |
| 48 | 253 | N1 | claude | 0.3805 |
| 49 | 7687 | N5 | tatoeba | 0.4036 |
| 50 | 548 | N2 | claude | 0.4042 |

## Junk evaluation

Overall junk rejected (verdict != accept): **97.07%** (n=1500, reject=1456, unsure=0, accept=44).

### Junk by type

| junk_type | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| bare | 214 | 99.53% | 213 | 0 | 1 |
| kana_pad | 214 | 98.60% | 211 | 0 | 3 |
| lesson_kana | 214 | 90.65% | 194 | 0 | 20 |
| repeat | 215 | 96.74% | 208 | 0 | 7 |
| salad | 215 | 99.53% | 214 | 0 | 1 |
| shuffle | 214 | 99.53% | 213 | 0 | 1 |
| truncate | 214 | 94.86% | 203 | 0 | 11 |

### Junk by level

| level | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| N5 | 404 | 97.28% | 393 | 0 | 11 |
| N4 | 409 | 96.82% | 396 | 0 | 13 |
| N3 | 328 | 97.26% | 319 | 0 | 9 |
| N2 | 246 | 95.93% | 236 | 0 | 10 |
| N1 | 113 | 99.12% | 112 | 0 | 1 |

## Release gate

| check | result | value |
|---|---|---|
| correct accepted >= 92% | PASS | 98.16% |
| wrong caught >= 85% | PASS | 97.38% |
| unsure <= 12% | PASS | 0.00% |
| right error type when caught >= 70% | PASS | 98.42% |
| N5 correct accepted >= overall - 5pp | PASS | 98.08% (overall 98.16%) |
| N5 wrong caught >= overall - 5pp | PASS | 97.48% (overall 97.38%) |
| N4 correct accepted >= overall - 5pp | PASS | 98.71% (overall 98.16%) |
| N4 wrong caught >= overall - 5pp | PASS | 98.82% (overall 97.38%) |
| N3 correct accepted >= overall - 5pp | PASS | 99.32% (overall 98.16%) |
| N3 wrong caught >= overall - 5pp | PASS | 98.08% (overall 97.38%) |
| N2 correct accepted >= overall - 5pp | PASS | 98.21% (overall 98.16%) |
| N2 wrong caught >= overall - 5pp | PASS | 93.77% (overall 97.38%) |
| N1 correct accepted >= overall - 6pp | PASS | 95.60% (overall 98.16%) |
| N1 wrong caught >= overall - 6pp | PASS | 91.46% (overall 97.38%) |
| junk rejected >= 95% | PASS | 97.07% |

Release gate: PASS
