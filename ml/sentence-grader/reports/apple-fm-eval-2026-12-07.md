# Apple FoundationModels vs. Kaeru Grader

## Coverage, Refusals & Latency

- Sample rows: 1150 (ours: 1150, apple: 1150, matched: 1150)
- Apple answered (`ok`): **1141** / 1150 (99.22%)
- Apple no-answer: **9** (0.78%) — refused: 1 (0.09%), error: 8 (0.70%)
- Apple latency (answered): median **983.8 ms**, p90 **1170.4 ms** (all rows: median 983.5 ms, p90 1173.1 ms)

## Overall Comparison

Rows both answered (`status == ok` for Apple) are compared head-to-head. The fallback column evaluates all matched rows with Apple's refused/error rows falling back to our model.

| metric | Ours (both answered) | Apple (both answered) | Ours (all matched) | Apple + fallback to ours (all) |
|---|---|---|---|---|
| validation rows (ok / wrong) | 992 (498 / 494) | 992 (498 / 494) | 1000 (500 / 500) | 1000 (500 / 500) |
| correct accepted | 98.59% | 48.19% | 98.60% | 48.40% |
| wrong caught | 94.74% | 60.12% | 94.80% | 60.60% |
| error-type acc (on caught wrong) | 95.94% | 18.86% | 95.99% | 20.46% |
| junk rejected (n=149 / 150) | 99.33% | 97.32% | 98.67% | 96.67% |

## Per-Level (Both Answered)

| level | n (ok/bad/junk) | no-ans | Ours ok acc | Apple ok acc | Ours wrong caught | Apple wrong caught | Ours err-type | Apple err-type | Ours junk rej | Apple junk rej |
|---|---|---|---|---|---|---|---|---|---|---|
| N5 | 226 (99/97/30) | 4 | 98.99% | 24.24% | 98.97% | 68.04% | 96.88% | 9.09% | 100.00% | 100.00% |
| N4 | 228 (99/100/29) | 2 | 97.98% | 32.32% | 96.00% | 65.00% | 97.92% | 16.92% | 96.55% | 96.55% |
| N3 | 227 (100/97/30) | 3 | 99.00% | 59.00% | 95.88% | 53.61% | 93.55% | 13.46% | 100.00% | 93.33% |
| N2 | 230 (100/100/30) | 0 | 98.00% | 53.00% | 92.00% | 57.00% | 95.65% | 26.32% | 100.00% | 96.67% |
| N1 | 230 (100/100/30) | 0 | 99.00% | 72.00% | 91.00% | 57.00% | 95.60% | 29.82% | 100.00% | 100.00% |

## Per-Level (Apple + Fallback to Ours, All Matched)

| level | n (ok/bad/junk) | fallback rows | Ours ok acc | Apple+FB ok acc | Ours wrong caught | Apple+FB wrong caught | Ours err-type | Apple+FB err-type | Ours junk rej | Apple+FB junk rej |
|---|---|---|---|---|---|---|---|---|---|---|
| N5 | 230 (100/100/30) | 4 | 99.00% | 25.00% | 99.00% | 69.00% | 96.97% | 13.04% | 100.00% | 100.00% |
| N4 | 230 (100/100/30) | 2 | 98.00% | 33.00% | 96.00% | 65.00% | 97.92% | 16.92% | 93.33% | 93.33% |
| N3 | 230 (100/100/30) | 3 | 99.00% | 59.00% | 96.00% | 55.00% | 93.75% | 18.18% | 100.00% | 93.33% |
| N2 | 230 (100/100/30) | 0 | 98.00% | 53.00% | 92.00% | 57.00% | 95.65% | 26.32% | 100.00% | 96.67% |
| N1 | 230 (100/100/30) | 0 | 99.00% | 72.00% | 91.00% | 57.00% | 95.60% | 29.82% | 100.00% | 100.00% |

## Per Error Type

| error_type | answered | no-ans | Ours caught/rej | Apple caught/rej | Apple+FB caught/rej | Ours err-type | Apple err-type | Apple+FB err-type |
|---|---|---|---|---|---|---|---|---|
| connection | 85 | 1 | 98.82% | 65.88% | 66.28% | 98.81% | 100.00% | 100.00% |
| meaning | 86 | 0 | 86.05% | 32.56% | 32.56% | 95.95% | 0.00% | 0.00% |
| register | 47 | 0 | 97.87% | 89.36% | 89.36% | 97.83% | 0.00% | 0.00% |
| particle | 46 | 1 | 97.83% | 73.91% | 74.47% | 93.33% | 0.00% | 2.86% |
| lookalike | 62 | 1 | 95.16% | 59.68% | 60.32% | 98.31% | 0.00% | 2.63% |
| ungrammatical | 84 | 2 | 96.43% | 79.76% | 80.23% | 98.77% | 0.00% | 2.90% |
| unnatural | 84 | 1 | 94.05% | 39.29% | 40.00% | 88.61% | 0.00% | 2.94% |
| junk | 149 | 1 | 99.33% | 97.32% | 96.67% | n/a | n/a | n/a |

## Disagreements (showing 30 of 453 verdict + 228 error-type disagreements)

| # | level | point_id | text | gold | ours | apple | apple explanation |
|---|---|---|---|---|---|---|---|
| 1 | N5 | n5-amari-zenzen | 毎日食べているのに、すしは全然食べません。 | incorrect (meaning) | incorrect (meaning, p=0.011) | correct | Structure and meaning match the target grammar point. |
| 2 | N5 | n5-chuu | 昨日は一日中ねていましたが、朝だけです。 | incorrect (meaning) | incorrect (meaning, p=0.019) | correct | Structure and meaning match target grammar point. |
| 3 | N5 | n5-ga-arimasu-imasu | 川に魚があります。 | incorrect (meaning) | incorrect (meaning, p=0.031) | correct | Natural sentence using が あります. |
| 4 | N5 | n5-ka-question | あなたの鼻は顔にありますか。 | incorrect (unnatural) | incorrect (unnatural, p=0.028) | correct | The sentence uses polite form + か structure correctly. |
| 5 | N5 | n5-koto-ga-dekiru | 私は口にご飯を入れて食べることができます。 | incorrect (unnatural) | incorrect (unnatural, p=0.018) | correct | Grammatical and uses 〜ことができる correctly. |
| 6 | N5 | n5-mae-ni | 食事の前に、ごはんを全部食べました。 | incorrect (meaning) | incorrect (meaning, p=0.022) | correct | Proper use of 〜前に with 食事 before eating. |
| 7 | N5 | n5-na-adjectives | 元気な私は、元気な朝に元気な声で元気な挨拶をした。 | incorrect (unnatural) | incorrect (unnatural, p=0.032) | correct | Proper use of な-adjectives with correct structure and meaning. |
| 8 | N5 | n5-nakereba | 来週は試験がないので、勉強しなければなりません。 | incorrect (meaning) | incorrect (meaning, p=0.019) | correct | Grammatical and uses 〜なければなりません correctly. |
| 9 | N5 | n5-ni-time | 午後二時三十一分二十五秒に、コーヒーを飲みました。 | incorrect (unnatural) | incorrect (meaning, p=0.008) | correct | Proper use of に with time and verb. |
| 10 | N5 | n5-ni-time | 昨日の夜八時に、私は昨日の夜ご飯を食べました。 | incorrect (unnatural) | incorrect (meaning, p=0.007) | correct | Proper use of に with time and verb. |
| 11 | N5 | n5-o-kudasai | 明日の天気をください。 | incorrect (unnatural) | incorrect (unnatural, p=0.014) | correct | Proper use of ください and を for requesting weather information. |
| 12 | N5 | n5-te-form-irregular | 掃除して、掃除して、洗濯して、掃除して、掃除しました。 | incorrect (unnatural) | incorrect (unnatural, p=0.011) | correct | Grammatical and uses the て-form correctly. |
| 13 | N5 | n5-te-form-ku-gu | 鳥は空を歩いて、魚は道を泳いで、寝ました。 | incorrect (unnatural) | incorrect (unnatural, p=0.017) | correct | All verbs use て-form correctly with く and ぐ endings. |
| 14 | N5 | n5-te-form-ku-gu | 先生の話を聞いて、先生は何も話しませんでした。 | incorrect (meaning) | incorrect (meaning, p=0.007) | correct | Proper use of て-form with く-ending verb 話しました. |
| 15 | N5 | n5-te-form-ku-gu | 靴を脱いで、靴のまま部屋に入りました。 | incorrect (meaning) | incorrect (meaning, p=0.007) | correct | Proper use of て-form with く-ending verb 靴を脱いで、靴のまま部屋に入りました。 |
| 16 | N5 | n5-te-form-u-tsu-ru | 犬が新聞を買って、家に帰りました。 | incorrect (unnatural) | incorrect (unnatural, p=0.018) | correct | Proper use of て-form with う-verbs ending in う, つ, or る. |
| 17 | N5 | n5-te-imasu | 今、雨が降っていました。 | incorrect (meaning) | incorrect (meaning, p=0.037) | correct | Sentence is complete, grammatical, and uses 〜ています with correct particle. |
| 18 | N5 | n5-te-imasu-state | 弟はまだ小さいですから、結婚しています。 | incorrect (meaning) | incorrect (meaning, p=0.015) | correct | Grammatical and uses 〜ています with correct meaning and structure. |
| 19 | N5 | n5-te-mo-ii | 禁煙の部屋で、たばこを吸ってもいいです。 | incorrect (meaning) | incorrect (meaning, p=0.030) | correct | Natural sentence using 〜てもいいです for permission. |
| 20 | N5 | n5-to-with | 私は自分と一緒に昼ごはんを食べました。 | incorrect (unnatural) | incorrect (unnatural, p=0.031) | correct | The sentence uses と correctly with 一緒に. |
| 21 | N5 | n5-dochira | 東京と京都とどれが古いですか。 | incorrect (meaning) | incorrect (meaning, p=0.016) | correct | Proper structure and meaning using どちらが |
| 22 | N5 | n5-nagara | 音楽を聞いたながら勉強します。 | incorrect (connection) | incorrect (connection, p=0.010) | correct | Grammatical and uses 〜ながら correctly. |
| 23 | N5 | n5-i-adj-past | こうかいしなかったことをこうかいしてます。 | correct | correct (p=0.999) | incorrect (connection) | Missing い-adjective past form かった or くありませんでした |
| 24 | N5 | n5-no-one | かれはちゃいろのめをしている。 | correct | correct (p=0.997) | incorrect (connection) | Missing な-adjective before なの. |
| 25 | N5 | n5-nagara | かれはうまれながらにちせいとびにめぐまれていた。 | correct | correct (p=0.999) | incorrect (connection) | Missing verb (ます-stem) before ながら. |
| 26 | N5 | n5-deshou | 彼は情報が入りしだい、私たちに連絡してきでしょうから。 | incorrect (connection) | incorrect (connection, p=0.039) | correct | Grammatical and uses 〜でしょう correctly. |
| 27 | N5 | n5-adverbs-ku-ni | なんでこの肝心な時にトムがいないんだよ！ | correct | correct (p=0.996) | incorrect (connection) | Missing 〜く or 〜に for adverb form. |
| 28 | N5 | n5-ni-target | 水の中に飛び込むぞ。 | correct | correct (p=0.945) | incorrect (connection) | Missing person before に |
| 29 | N5 | n5-i-adjectives | とむって、いいひとそうね。 | correct | correct (p=0.998) | incorrect (connection) | Missing い-adjective before ひと |
| 30 | N5 | n5-de-means | かれはいまへやのなかでものをせいとんしている。 | correct | correct (p=0.996) | incorrect (connection) | Missing verb after で |
