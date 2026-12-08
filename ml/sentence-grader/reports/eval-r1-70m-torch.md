# Evaluation `r1-70m-torch` (PyTorch (fp32))

- Run: `r1-70m` (`70m`, `sbintuitions/modernbert-ja-70m`)
- Validation rows: 3832 (correct 1497, wrong 2335)
- Temperature: `2.7875`; global thresholds: accept `0.4209`, reject `0.4209`

## Overall

| metric | value |
|---|---|
| correct accepted | 96.46% |
| wrong caught | 96.49% |
| unsure | 0.44% |
| right error type when caught | 96.98% |

## Confusion matrix

| label \ verdict | accept | unsure | reject | total |
|---|---|---|---|---|
| correct | 1444 | 10 | 43 | 1497 |
| wrong | 75 | 7 | 2253 | 2335 |
| total | 1519 | 17 | 2296 | 3832 |

## Per-level

| level | n | correct | wrong | correct accepted | wrong caught | unsure | right error type | thresholds |
|---|---|---|---|---|---|---|---|---|
| N5 | 1145 | 326 | 819 | 96.93% | 97.80% | 0.00% | 97.88% | per-level |
| N4 | 960 | 345 | 615 | 97.97% | 97.72% | 0.00% | 98.34% | per-level |
| N3 | 826 | 306 | 520 | 98.69% | 96.73% | 0.00% | 96.82% | per-level |
| N2 | 522 | 274 | 248 | 96.72% | 94.76% | 0.00% | 93.62% | per-level |
| N1 | 379 | 246 | 133 | 90.65% | 84.96% | 4.49% | 91.15% | per-level |

## Per-source

| source | n | correct | wrong | correct accepted | wrong caught | unsure | right error type |
|---|---|---|---|---|---|---|---|
| claude | 777 | 227 | 550 | 91.19% | 89.82% | 1.80% | 88.06% |
| kaeru | 166 | 79 | 87 | 84.81% | 96.55% | 0.60% | 97.62% |
| tatoeba | 2889 | 1191 | 1698 | 98.24% | 98.65% | 0.07% | 99.58% |

## 50 worst false-rejects

| # | row | level | source | p |
|---|---|---|---|---|
| 1 | 345 | N2 | claude | 0.0090 |
| 2 | 1435 | N4 | tatoeba | 0.0108 |
| 3 | 1446 | N3 | tatoeba | 0.0185 |
| 4 | 906 | N4 | kaeru | 0.0312 |
| 5 | 858 | N2 | kaeru | 0.0322 |
| 6 | 1359 | N4 | tatoeba | 0.0350 |
| 7 | 892 | N4 | kaeru | 0.0525 |
| 8 | 1445 | N5 | tatoeba | 0.0598 |
| 9 | 16 | N1 | claude | 0.0613 |
| 10 | 1019 | N3 | tatoeba | 0.0633 |
| 11 | 2015 | N5 | tatoeba | 0.0705 |
| 12 | 1870 | N5 | tatoeba | 0.0743 |
| 13 | 794 | N1 | kaeru | 0.0830 |
| 14 | 235 | N1 | claude | 0.0877 |
| 15 | 1020 | N4 | tatoeba | 0.0915 |
| 16 | 942 | N5 | kaeru | 0.0977 |
| 17 | 283 | N2 | claude | 0.1006 |
| 18 | 733 | N5 | claude | 0.1070 |
| 19 | 226 | N1 | claude | 0.1171 |
| 20 | 3287 | N5 | tatoeba | 0.1605 |
| 21 | 3333 | N2 | tatoeba | 0.1669 |
| 22 | 3180 | N4 | tatoeba | 0.1793 |
| 23 | 859 | N2 | kaeru | 0.1967 |
| 24 | 1362 | N2 | tatoeba | 0.2022 |
| 25 | 3294 | N1 | tatoeba | 0.2039 |
| 26 | 1330 | N5 | tatoeba | 0.2056 |
| 27 | 2757 | N5 | tatoeba | 0.2471 |
| 28 | 993 | N4 | tatoeba | 0.2551 |
| 29 | 824 | N2 | kaeru | 0.2766 |
| 30 | 926 | N5 | kaeru | 0.2963 |
| 31 | 807 | N1 | kaeru | 0.3006 |
| 32 | 3100 | N5 | tatoeba | 0.3174 |
| 33 | 160 | N1 | claude | 0.3309 |
| 34 | 102 | N1 | claude | 0.3319 |
| 35 | 68 | N1 | claude | 0.3578 |
| 36 | 2621 | N2 | tatoeba | 0.3641 |
| 37 | 1726 | N3 | tatoeba | 0.3873 |
| 38 | 2955 | N2 | tatoeba | 0.4378 |
| 39 | 871 | N3 | kaeru | 0.4527 |
| 40 | 120 | N1 | claude | 0.5434 |
| 41 | 220 | N1 | claude | 0.5995 |
| 42 | 801 | N1 | kaeru | 0.6453 |
| 43 | 217 | N1 | claude | 0.6509 |

## Release gate

| check | result | value |
|---|---|---|
| correct accepted >= 92% | PASS | 96.46% |
| wrong caught >= 85% | PASS | 96.49% |
| unsure <= 12% | PASS | 0.44% |
| right error type when caught >= 70% | PASS | 96.98% |
| N5 correct accepted >= overall - 5pp | PASS | 96.93% (overall 96.46%) |
| N5 wrong caught >= overall - 5pp | PASS | 97.80% (overall 96.49%) |
| N4 correct accepted >= overall - 5pp | PASS | 97.97% (overall 96.46%) |
| N4 wrong caught >= overall - 5pp | PASS | 97.72% (overall 96.49%) |
| N3 correct accepted >= overall - 5pp | PASS | 98.69% (overall 96.46%) |
| N3 wrong caught >= overall - 5pp | PASS | 96.73% (overall 96.49%) |
| N2 correct accepted >= overall - 5pp | PASS | 96.72% (overall 96.46%) |
| N2 wrong caught >= overall - 5pp | PASS | 94.76% (overall 96.49%) |
| N1 correct accepted >= overall - 5pp | FAIL | 90.65% (overall 96.46%) |
| N1 wrong caught >= overall - 5pp | FAIL | 84.96% (overall 96.49%) |

Release gate: FAIL
