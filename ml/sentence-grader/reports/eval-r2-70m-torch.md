# Evaluation `r2-70m` (PyTorch (fp32))

- Run: `r2-70m` (`70m`, `sbintuitions/modernbert-ja-70m`)
- Validation rows: 4114 (correct 1618, wrong 2496)
- Temperature: `2.8931`; global thresholds: accept `0.4051`, reject `0.4051`

## Overall

| metric | value |
|---|---|
| correct accepted | 95.98% |
| wrong caught | 96.19% |
| unsure | 0.34% |
| right error type when caught | 97.54% |

## Confusion matrix

| label \ verdict | accept | unsure | reject | total |
|---|---|---|---|---|
| correct | 1553 | 9 | 56 | 1618 |
| wrong | 90 | 5 | 2401 | 2496 |
| total | 1643 | 14 | 2457 | 4114 |

## Per-level

| level | n | correct | wrong | correct accepted | wrong caught | unsure | right error type | thresholds |
|---|---|---|---|---|---|---|---|---|
| N5 | 1190 | 355 | 835 | 96.06% | 97.49% | 0.00% | 98.40% | per-level |
| N4 | 1017 | 371 | 646 | 97.57% | 97.52% | 0.00% | 98.73% | per-level |
| N3 | 870 | 324 | 546 | 97.22% | 96.52% | 0.00% | 96.96% | per-level |
| N2 | 552 | 300 | 252 | 96.33% | 94.84% | 0.00% | 96.23% | per-level |
| N1 | 485 | 268 | 217 | 91.79% | 88.02% | 2.89% | 93.19% | per-level |

## Per-source

| source | n | correct | wrong | correct accepted | wrong caught | unsure | right error type |
|---|---|---|---|---|---|---|---|
| claude | 892 | 260 | 632 | 90.77% | 89.72% | 1.23% | 91.53% |
| kaeru | 167 | 77 | 90 | 87.01% | 95.56% | 1.20% | 96.51% |
| tatoeba | 3055 | 1281 | 1774 | 97.58% | 98.53% | 0.03% | 99.54% |

## 50 worst false-rejects

| # | row | level | source | p |
|---|---|---|---|---|
| 1 | 453 | N2 | claude | 0.0085 |
| 2 | 1068 | N5 | tatoeba | 0.0135 |
| 3 | 21 | N1 | claude | 0.0141 |
| 4 | 2709 | N5 | tatoeba | 0.0152 |
| 5 | 1578 | N4 | tatoeba | 0.0165 |
| 6 | 1021 | N4 | kaeru | 0.0215 |
| 7 | 1042 | N5 | kaeru | 0.0228 |
| 8 | 1884 | N3 | tatoeba | 0.0248 |
| 9 | 1589 | N5 | tatoeba | 0.0259 |
| 10 | 848 | N5 | claude | 0.0260 |
| 11 | 349 | N2 | claude | 0.0413 |
| 12 | 2032 | N5 | tatoeba | 0.0424 |
| 13 | 1057 | N5 | kaeru | 0.0426 |
| 14 | 2417 | N3 | tatoeba | 0.0485 |
| 15 | 1499 | N4 | tatoeba | 0.0529 |
| 16 | 1028 | N4 | kaeru | 0.0531 |
| 17 | 25 | N1 | claude | 0.0564 |
| 18 | 1007 | N4 | kaeru | 0.0564 |
| 19 | 1058 | N5 | kaeru | 0.0675 |
| 20 | 1113 | N4 | tatoeba | 0.0694 |
| 21 | 1303 | N3 | tatoeba | 0.0830 |
| 22 | 228 | N1 | claude | 0.0839 |
| 23 | 377 | N2 | claude | 0.0885 |
| 24 | 1055 | N5 | kaeru | 0.0953 |
| 25 | 1469 | N5 | tatoeba | 0.0986 |
| 26 | 972 | N2 | kaeru | 0.1029 |
| 27 | 1139 | N3 | tatoeba | 0.1217 |
| 28 | 245 | N1 | claude | 0.1344 |
| 29 | 1590 | N3 | tatoeba | 0.1423 |
| 30 | 127 | N1 | claude | 0.1485 |
| 31 | 3209 | N5 | tatoeba | 0.1541 |
| 32 | 3903 | N5 | tatoeba | 0.1725 |
| 33 | 1267 | N5 | tatoeba | 0.1774 |
| 34 | 2189 | N5 | tatoeba | 0.1933 |
| 35 | 310 | N1 | claude | 0.1992 |
| 36 | 3940 | N3 | tatoeba | 0.2120 |
| 37 | 2615 | N3 | tatoeba | 0.2412 |
| 38 | 3412 | N4 | tatoeba | 0.2452 |
| 39 | 3576 | N2 | tatoeba | 0.2634 |
| 40 | 103 | N1 | claude | 0.2664 |
| 41 | 2825 | N2 | tatoeba | 0.2856 |
| 42 | 1017 | N4 | kaeru | 0.2980 |
| 43 | 445 | N2 | claude | 0.3064 |
| 44 | 251 | N1 | claude | 0.3163 |
| 45 | 3045 | N4 | tatoeba | 0.3275 |
| 46 | 3327 | N2 | tatoeba | 0.3632 |
| 47 | 3456 | N2 | tatoeba | 0.3641 |
| 48 | 1364 | N3 | tatoeba | 0.4039 |
| 49 | 324 | N1 | claude | 0.4065 |
| 50 | 107 | N1 | claude | 0.4104 |

## Release gate

| check | result | value |
|---|---|---|
| correct accepted >= 92% | PASS | 95.98% |
| wrong caught >= 85% | PASS | 96.19% |
| unsure <= 12% | PASS | 0.34% |
| right error type when caught >= 70% | PASS | 97.54% |
| N5 correct accepted >= overall - 5pp | PASS | 96.06% (overall 95.98%) |
| N5 wrong caught >= overall - 5pp | PASS | 97.49% (overall 96.19%) |
| N4 correct accepted >= overall - 5pp | PASS | 97.57% (overall 95.98%) |
| N4 wrong caught >= overall - 5pp | PASS | 97.52% (overall 96.19%) |
| N3 correct accepted >= overall - 5pp | PASS | 97.22% (overall 95.98%) |
| N3 wrong caught >= overall - 5pp | PASS | 96.52% (overall 96.19%) |
| N2 correct accepted >= overall - 5pp | PASS | 96.33% (overall 95.98%) |
| N2 wrong caught >= overall - 5pp | PASS | 94.84% (overall 96.19%) |
| N1 correct accepted >= overall - 9pp | PASS | 91.79% (overall 95.98%) |
| N1 wrong caught >= overall - 9pp | PASS | 88.02% (overall 96.19%) |

Release gate: PASS
