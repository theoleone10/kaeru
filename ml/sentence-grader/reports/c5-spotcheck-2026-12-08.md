# C5 Spot-Check 2026-12-08

- Sampled: 150 of 1695 C5 rows across 150 points
- Judged: 98 (unparsed/missing: 52)
- Actually wrong (`incorrect`): **98/98 (100.0%)**
- Judged `correct` (false negatives): **0/98 (0.0%)**
- `error_type` fits: **96/98 (98.0%)** of judged wrong; **96/98 (98.0%)** overall

## Per error_type

| error_type | judged | actually wrong | wrong share | type fits | type fits (of wrong) | judged correct |
|---|---|---|---|---|---|---|
| lookalike | 13 | 13 | 100.0% | 12 | 92.3% | 0 |
| meaning | 18 | 18 | 100.0% | 17 | 94.4% | 0 |
| particle | 25 | 25 | 100.0% | 25 | 100.0% | 0 |
| register | 9 | 9 | 100.0% | 9 | 100.0% | 0 |
| ungrammatical | 20 | 20 | 100.0% | 20 | 100.0% | 0 |
| unnatural | 13 | 13 | 100.0% | 13 | 100.0% | 0 |

## Rows judged correct (0)

None.

## Rows judged wrong with mismatched error_type (2)

| point_id | claimed error_type | text | author note | judge note |
|---|---|---|---|---|
| n5-te-imasu-state | lookalike | 私はぜひボストンに住んでいる。 | Uses 〜ている with ぜひ where 〜てみたい or 〜たい is required. | ぜひ requires desire like 住みたい; 住んでいる is a meaning mismatch, not lookalike. |
| n5-ni-time | meaning | 党派は昨日に二つに分裂した。 | Relative time word 昨日 cannot take time particle に. | 昨日 cannot take に; this is a particle error, not meaning. |
