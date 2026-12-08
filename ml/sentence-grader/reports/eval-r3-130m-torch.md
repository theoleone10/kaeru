# Evaluation `r3-130m` (PyTorch (fp32))

- Run: `r3-130m` (`130m`, `sbintuitions/modernbert-ja-130m`)
- Validation rows: 5533 (correct 2211, wrong 3322)
- Junk eval rows: 1500 (`C:\Users\theoh\coding\kaeru\ml\sentence-grader\data\junk_eval.jsonl`)
- Temperature: `2.3115`; global thresholds: accept `0.4903`, reject `0.4903`

## Overall

| metric | value |
|---|---|
| correct accepted | 98.60% |
| wrong caught | 97.26% |
| unsure | 0.00% |
| right error type when caught | 98.20% |
| junk rejected | 97.53% |

## Confusion matrix

| label \ verdict | accept | unsure | reject | total |
|---|---|---|---|---|
| correct | 2180 | 0 | 31 | 2211 |
| wrong | 91 | 0 | 3231 | 3322 |
| total | 2271 | 0 | 3262 | 5533 |

## Per-level

| level | n | correct | wrong | correct accepted | wrong caught | unsure | right error type | thresholds |
|---|---|---|---|---|---|---|---|---|
| N5 | 1554 | 478 | 1076 | 98.74% | 98.88% | 0.00% | 98.21% | per-level |
| N4 | 1449 | 509 | 940 | 98.62% | 97.45% | 0.00% | 99.34% | per-level |
| N3 | 1189 | 445 | 744 | 98.43% | 97.85% | 0.00% | 97.80% | per-level |
| N2 | 737 | 424 | 313 | 98.11% | 93.93% | 0.00% | 98.30% | per-level |
| N1 | 604 | 355 | 249 | 99.15% | 91.97% | 0.00% | 94.76% | per-level |

## Per-source

| source | n | correct | wrong | correct accepted | wrong caught | unsure | right error type |
|---|---|---|---|---|---|---|---|
| claude | 1009 | 366 | 643 | 98.36% | 91.29% | 0.00% | 92.16% |
| junk | 397 | 0 | 397 | n/a | 97.98% | 0.00% | 99.23% |
| kaeru | 216 | 102 | 114 | 97.06% | 94.74% | 0.00% | 98.15% |
| tatoeba | 3911 | 1743 | 2168 | 98.74% | 99.03% | 0.00% | 99.67% |

## 50 worst false-rejects

| # | row | level | source | p |
|---|---|---|---|---|
| 1 | 965 | N5 | claude | 0.0106 |
| 2 | 2282 | N4 | tatoeba | 0.0188 |
| 3 | 600 | N2 | claude | 0.0191 |
| 4 | 5154 | N5 | tatoeba | 0.0213 |
| 5 | 2689 | N4 | tatoeba | 0.0251 |
| 6 | 2295 | N3 | tatoeba | 0.0267 |
| 7 | 1517 | N2 | kaeru | 0.0268 |
| 8 | 2294 | N5 | tatoeba | 0.0305 |
| 9 | 2245 | N5 | tatoeba | 0.0326 |
| 10 | 547 | N2 | claude | 0.0348 |
| 11 | 2179 | N4 | tatoeba | 0.0419 |
| 12 | 4498 | N2 | tatoeba | 0.0457 |
| 13 | 4126 | N5 | tatoeba | 0.0741 |
| 14 | 348 | N1 | claude | 0.0849 |
| 15 | 3828 | N4 | tatoeba | 0.1083 |
| 16 | 4727 | N4 | tatoeba | 0.1158 |
| 17 | 3410 | N2 | tatoeba | 0.1175 |
| 18 | 2011 | N3 | tatoeba | 0.1278 |
| 19 | 2275 | N4 | tatoeba | 0.1337 |
| 20 | 1564 | N4 | kaeru | 0.1835 |
| 21 | 3869 | N1 | tatoeba | 0.2052 |
| 22 | 448 | N2 | claude | 0.2277 |
| 23 | 2170 | N3 | tatoeba | 0.2345 |
| 24 | 2448 | N3 | tatoeba | 0.2463 |
| 25 | 3297 | N3 | tatoeba | 0.2596 |
| 26 | 5111 | N3 | tatoeba | 0.3518 |
| 27 | 3985 | N5 | tatoeba | 0.4343 |
| 28 | 301 | N1 | claude | 0.4417 |
| 29 | 3983 | N3 | tatoeba | 0.4816 |
| 30 | 1518 | N2 | kaeru | 0.5485 |
| 31 | 5038 | N2 | tatoeba | 0.5533 |

## Junk evaluation

Overall junk rejected (verdict != accept): **97.53%** (n=1500, reject=1463, unsure=0, accept=37).

### Junk by type

| junk_type | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| bare | 214 | 99.53% | 213 | 0 | 1 |
| kana_pad | 214 | 98.60% | 211 | 0 | 3 |
| lesson_kana | 215 | 96.28% | 207 | 0 | 8 |
| repeat | 214 | 92.99% | 199 | 0 | 15 |
| salad | 215 | 98.14% | 211 | 0 | 4 |
| shuffle | 214 | 99.53% | 213 | 0 | 1 |
| truncate | 214 | 97.66% | 209 | 0 | 5 |

### Junk by level

| level | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| N5 | 396 | 97.98% | 388 | 0 | 8 |
| N4 | 409 | 96.58% | 395 | 0 | 14 |
| N3 | 349 | 97.42% | 340 | 0 | 9 |
| N2 | 244 | 98.36% | 240 | 0 | 4 |
| N1 | 102 | 98.04% | 100 | 0 | 2 |

## Release gate

| check | result | value |
|---|---|---|
| correct accepted >= 92% | PASS | 98.60% |
| wrong caught >= 85% | PASS | 97.26% |
| unsure <= 12% | PASS | 0.00% |
| right error type when caught >= 70% | PASS | 98.20% |
| N5 correct accepted >= overall - 5pp | PASS | 98.74% (overall 98.60%) |
| N5 wrong caught >= overall - 5pp | PASS | 98.88% (overall 97.26%) |
| N4 correct accepted >= overall - 5pp | PASS | 98.62% (overall 98.60%) |
| N4 wrong caught >= overall - 5pp | PASS | 97.45% (overall 97.26%) |
| N3 correct accepted >= overall - 5pp | PASS | 98.43% (overall 98.60%) |
| N3 wrong caught >= overall - 5pp | PASS | 97.85% (overall 97.26%) |
| N2 correct accepted >= overall - 5pp | PASS | 98.11% (overall 98.60%) |
| N2 wrong caught >= overall - 5pp | PASS | 93.93% (overall 97.26%) |
| N1 correct accepted >= overall - 6pp | PASS | 99.15% (overall 98.60%) |
| N1 wrong caught >= overall - 6pp | PASS | 91.97% (overall 97.26%) |
| junk rejected >= 95% | PASS | 97.53% |

Release gate: PASS
