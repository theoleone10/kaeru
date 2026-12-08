# Evaluation `r2-130m-baseline` (PyTorch (fp32))

- Run: `r2-130m` (`130m`, `sbintuitions/modernbert-ja-130m`)
- Validation rows: 4114 (correct 1618, wrong 2496)
- Junk eval rows: 1500 (`C:\Users\theoh\coding\kaeru\ml\sentence-grader\data\junk_eval.jsonl`)
- Temperature: `2.5117`; global thresholds: accept `0.4343`, reject `0.4343`

## Overall

| metric | value |
|---|---|
| correct accepted | 97.40% |
| wrong caught | 97.20% |
| unsure | 0.00% |
| right error type when caught | 97.44% |
| junk rejected | 42.53% |

## Confusion matrix

| label \ verdict | accept | unsure | reject | total |
|---|---|---|---|---|
| correct | 1576 | 0 | 42 | 1618 |
| wrong | 70 | 0 | 2426 | 2496 |
| total | 1646 | 0 | 2468 | 4114 |

## Per-level

| level | n | correct | wrong | correct accepted | wrong caught | unsure | right error type | thresholds |
|---|---|---|---|---|---|---|---|---|
| N5 | 1190 | 355 | 835 | 97.18% | 97.84% | 0.00% | 98.16% | per-level |
| N4 | 1017 | 371 | 646 | 97.04% | 98.30% | 0.00% | 98.43% | per-level |
| N3 | 870 | 324 | 546 | 98.77% | 97.62% | 0.00% | 97.19% | per-level |
| N2 | 552 | 300 | 252 | 96.67% | 95.63% | 0.00% | 95.85% | per-level |
| N1 | 485 | 268 | 217 | 97.39% | 92.17% | 0.00% | 94.00% | per-level |

## Per-source

| source | n | correct | wrong | correct accepted | wrong caught | unsure | right error type |
|---|---|---|---|---|---|---|---|
| claude | 892 | 260 | 632 | 96.54% | 94.15% | 0.00% | 91.09% |
| kaeru | 167 | 77 | 90 | 93.51% | 95.56% | 0.00% | 96.51% |
| tatoeba | 3055 | 1281 | 1774 | 97.81% | 98.37% | 0.00% | 99.66% |

## 50 worst false-rejects

| # | row | level | source | p |
|---|---|---|---|---|
| 1 | 1578 | N4 | tatoeba | 0.0101 |
| 2 | 453 | N2 | claude | 0.0112 |
| 3 | 1042 | N5 | kaeru | 0.0121 |
| 4 | 848 | N5 | claude | 0.0176 |
| 5 | 1590 | N3 | tatoeba | 0.0190 |
| 6 | 1884 | N3 | tatoeba | 0.0242 |
| 7 | 1499 | N4 | tatoeba | 0.0253 |
| 8 | 1896 | N4 | tatoeba | 0.0273 |
| 9 | 1007 | N4 | kaeru | 0.0344 |
| 10 | 3828 | N5 | tatoeba | 0.0393 |
| 11 | 3209 | N5 | tatoeba | 0.0406 |
| 12 | 3331 | N5 | tatoeba | 0.0425 |
| 13 | 1589 | N5 | tatoeba | 0.0428 |
| 14 | 972 | N2 | kaeru | 0.0450 |
| 15 | 2476 | N2 | tatoeba | 0.0471 |
| 16 | 21 | N1 | claude | 0.0480 |
| 17 | 3680 | N2 | tatoeba | 0.0580 |
| 18 | 1235 | N5 | tatoeba | 0.0754 |
| 19 | 1021 | N4 | kaeru | 0.0927 |
| 20 | 2825 | N2 | tatoeba | 0.1371 |
| 21 | 3242 | N4 | tatoeba | 0.1433 |
| 22 | 3743 | N4 | tatoeba | 0.1564 |
| 23 | 1891 | N1 | tatoeba | 0.1649 |
| 24 | 2144 | N2 | tatoeba | 0.1849 |
| 25 | 2727 | N2 | tatoeba | 0.1926 |
| 26 | 2706 | N1 | tatoeba | 0.2330 |
| 27 | 228 | N1 | claude | 0.2576 |
| 28 | 2966 | N5 | tatoeba | 0.2709 |
| 29 | 1908 | N4 | tatoeba | 0.2751 |
| 30 | 1057 | N5 | kaeru | 0.2781 |
| 31 | 3045 | N4 | tatoeba | 0.2786 |
| 32 | 103 | N1 | claude | 0.3034 |
| 33 | 472 | N2 | claude | 0.3105 |
| 34 | 349 | N2 | claude | 0.3165 |
| 35 | 2032 | N5 | tatoeba | 0.3261 |
| 36 | 2845 | N4 | tatoeba | 0.3539 |
| 37 | 1364 | N3 | tatoeba | 0.3553 |
| 38 | 1547 | N4 | tatoeba | 0.3677 |
| 39 | 3120 | N3 | tatoeba | 0.4048 |
| 40 | 3327 | N2 | tatoeba | 0.4175 |
| 41 | 227 | N1 | claude | 0.5061 |
| 42 | 307 | N1 | claude | 0.5240 |

## Junk evaluation

Overall junk rejected (verdict != accept): **42.53%** (n=1500, reject=638, unsure=0, accept=862).

### Junk by type

| junk_type | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| bare | 214 | 2.34% | 5 | 0 | 209 |
| kana_pad | 214 | 18.22% | 39 | 0 | 175 |
| lesson_kana | 215 | 48.37% | 104 | 0 | 111 |
| repeat | 214 | 71.50% | 153 | 0 | 61 |
| salad | 215 | 69.77% | 150 | 0 | 65 |
| shuffle | 214 | 81.78% | 175 | 0 | 39 |
| truncate | 214 | 5.61% | 12 | 0 | 202 |

### Junk by level

| level | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| N5 | 396 | 39.39% | 156 | 0 | 240 |
| N4 | 409 | 44.01% | 180 | 0 | 229 |
| N3 | 349 | 43.55% | 152 | 0 | 197 |
| N2 | 244 | 43.44% | 106 | 0 | 138 |
| N1 | 102 | 43.14% | 44 | 0 | 58 |

## Release gate

| check | result | value |
|---|---|---|
| correct accepted >= 92% | PASS | 97.40% |
| wrong caught >= 85% | PASS | 97.20% |
| unsure <= 12% | PASS | 0.00% |
| right error type when caught >= 70% | PASS | 97.44% |
| N5 correct accepted >= overall - 5pp | PASS | 97.18% (overall 97.40%) |
| N5 wrong caught >= overall - 5pp | PASS | 97.84% (overall 97.20%) |
| N4 correct accepted >= overall - 5pp | PASS | 97.04% (overall 97.40%) |
| N4 wrong caught >= overall - 5pp | PASS | 98.30% (overall 97.20%) |
| N3 correct accepted >= overall - 5pp | PASS | 98.77% (overall 97.40%) |
| N3 wrong caught >= overall - 5pp | PASS | 97.62% (overall 97.20%) |
| N2 correct accepted >= overall - 5pp | PASS | 96.67% (overall 97.40%) |
| N2 wrong caught >= overall - 5pp | PASS | 95.63% (overall 97.20%) |
| N1 correct accepted >= overall - 6pp | PASS | 97.39% (overall 97.40%) |
| N1 wrong caught >= overall - 6pp | PASS | 92.17% (overall 97.20%) |
| junk rejected >= 95% | FAIL | 42.53% |

Release gate: FAIL
