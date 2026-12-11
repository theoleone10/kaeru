# Evaluation `r4-on-r5val` (PyTorch (fp32))

- Run: `r4-130m` (`130m`, `sbintuitions/modernbert-ja-130m`)
- Validation rows: 11817 (correct 5498, wrong 6319)
- Junk eval rows: 1500 (`C:\Users\theoh\coding\kaeru\ml\sentence-grader\data\junk_eval.jsonl`)
- Temperature: `2.1436`; global thresholds: accept `0.4636`, reject `0.4636`

## Overall

| metric | value |
|---|---|
| correct accepted | 96.65% |
| wrong caught | 96.15% |
| unsure | 0.00% |
| right error type when caught | 98.17% |
| junk rejected | 97.73% |

## Confusion matrix

| label \ verdict | accept | unsure | reject | total |
|---|---|---|---|---|
| correct | 5314 | 0 | 184 | 5498 |
| wrong | 243 | 0 | 6076 | 6319 |
| total | 5557 | 0 | 6260 | 11817 |

## Per-level

| level | n | correct | wrong | correct accepted | wrong caught | unsure | right error type | thresholds |
|---|---|---|---|---|---|---|---|---|
| N5 | 4042 | 1902 | 2140 | 95.69% | 97.62% | 0.00% | 98.85% | per-level |
| N4 | 3847 | 1869 | 1978 | 96.84% | 97.27% | 0.00% | 98.96% | per-level |
| N3 | 2562 | 1205 | 1357 | 97.84% | 96.17% | 0.00% | 98.24% | per-level |
| N2 | 835 | 348 | 487 | 97.41% | 88.30% | 0.00% | 95.12% | per-level |
| N1 | 531 | 174 | 357 | 95.40% | 91.88% | 0.00% | 92.99% | per-level |

## Per-source

| source | n | correct | wrong | correct accepted | wrong caught | unsure | right error type |
|---|---|---|---|---|---|---|---|
| claude | 1305 | 272 | 1033 | 87.50% | 82.09% | 0.00% | 89.15% |
| junk | 611 | 0 | 611 | n/a | 98.53% | 0.00% | 99.17% |
| kaeru | 438 | 295 | 143 | 90.85% | 95.80% | 0.00% | 96.35% |
| tatoeba | 9463 | 4931 | 4532 | 97.51% | 99.05% | 0.00% | 99.80% |

## 50 worst false-rejects

| # | row | level | source | p | point_id | text |
|---|---|---|---|---|---|---|
| 1 | 7348 | N5 | tatoeba | 0.0034 | n5-ni-target | 何を小さなことに大騒ぎしているのか。 |
| 2 | 3691 | N5 | tatoeba | 0.0042 | n5-ta-hou-ga-ii | 黙っとく方がいい時もある。 |
| 3 | 8996 | N4 | tatoeba | 0.0046 | n4-mama | この自転車は今月の初めからここに置かれたままだ。 |
| 4 | 3633 | N5 | tatoeba | 0.0048 | n5-deshita | たいぽでした。 |
| 5 | 2669 | N5 | tatoeba | 0.0049 | n5-question-word-ka | あー、何か今日は何もしたくない気分だよ。 |
| 6 | 2280 | N5 | kaeru | 0.0053 | n5-adjective-te | 姉は医者で、兄は先生です。 |
| 7 | 3725 | N4 | tatoeba | 0.0060 | n4-toku | それは黙っどいてくださいね。 |
| 8 | 610 | N5 | claude | 0.0064 | n5-question-word-ka | 試験の日は、来週の水曜日のどこかです。 |
| 9 | 5698 | N4 | tatoeba | 0.0065 | n4-sugiru | 時早く過ぎる。 |
| 10 | 2353 | N5 | kaeru | 0.0065 | n5-yori | 東京は大阪より大きいです。 |
| 11 | 2221 | N4 | kaeru | 0.0081 | n4-node | 明日は休みなので、遅くまで寝ます。 |
| 12 | 2341 | N5 | kaeru | 0.0083 | n5-te-form | 朝ご飯を食べて、学校へ行きます。 |
| 13 | 6488 | N5 | tatoeba | 0.0091 | n5-mashou | 私があなたにそのお金を払いましょう。 |
| 14 | 11694 | N4 | tatoeba | 0.0094 | n4-chau | 誰かが私の靴を間違えて履いてっちゃったのよ。 |
| 15 | 11567 | N5 | tatoeba | 0.0101 | n5-te-form-u-tsu-ru | 彼からはまだ何も言ってきていない。 |
| 16 | 6174 | N5 | tatoeba | 0.0107 | n5-mashou | 私はあなたに絵を見せましょう。 |
| 17 | 2076 | N2 | kaeru | 0.0108 | n2-ue-de | 引き受けた上は、最後までやるつもりだ。 |
| 18 | 1140 | N3 | claude | 0.0127 | n3-ni-kanshite | 来週の会議に関して、メールを送りました。 |
| 19 | 5837 | N5 | tatoeba | 0.0133 | n5-deshou | 私は本を読んでいるでしょう。 |
| 20 | 2142 | N3 | kaeru | 0.0150 | n3-okage-de | 薬を飲んだおかげで、熱が下がりました。 |
| 21 | 3632 | N5 | tatoeba | 0.0162 | n5-deshita | タイポでした。 |
| 22 | 8331 | N5 | tatoeba | 0.0166 | n5-kono-sono-ano | その生徒はカンニングの現場を見つかった。 |
| 23 | 5210 | N4 | tatoeba | 0.0176 | n4-mieru-kikoeru | 窓を掃除した後、はっきりと外が見えた。 |
| 24 | 5144 | N5 | tatoeba | 0.0179 | n5-mashita | 大きな声で話してください、聞こえませんでした。 |
| 25 | 6512 | N5 | tatoeba | 0.0180 | n5-de-means | 子供達は何にでも好奇心を持っている。 |
| 26 | 1211 | N4 | claude | 0.0183 | n4-shi | 明日は早いし、もう寝ます。 |
| 27 | 9433 | N5 | tatoeba | 0.0195 | n5-to-with | あなたは自分を何だといわれるのですか。 |
| 28 | 1263 | N5 | claude | 0.0204 | n5-ka-or | 昼ごはんはうどんかそばを食べる。 |
| 29 | 248 | N2 | claude | 0.0206 | n2-nu | 今夜は何も食べぬので、ごはんはいりません。 |
| 30 | 6467 | N5 | tatoeba | 0.0211 | n5-mashou | 私が機械を作動させましょう。 |
| 31 | 4120 | N3 | tatoeba | 0.0213 | n3-ni-kurabete | 彼の最近作の小説は以前のに比べて長足の進歩を示している。 |
| 32 | 8298 | N5 | tatoeba | 0.0214 | n5-question-word-ka | その男はコートの裏側に何か持っていた。 |
| 33 | 2302 | N5 | kaeru | 0.0215 | n5-ga-but | この店は高いですが、おいしいです。 |
| 34 | 2797 | N5 | tatoeba | 0.0225 | n5-ga-suki | 彼は車が大好きだが、逆に弟は車が大嫌いだ。 |
| 35 | 9723 | N4 | tatoeba | 0.0225 | n4-te-morau | 教科書忘れちゃったんだけど見してもらってもいい？ |
| 36 | 10011 | N5 | tatoeba | 0.0230 | n5-masu | わかります。 |
| 37 | 1137 | N3 | claude | 0.0260 | n3-kurai-degree | 名前ぐらい書いてください。 |
| 38 | 9715 | N3 | tatoeba | 0.0270 | n3-hodo | 早く寝れば寝るほど、早く起きる。 |
| 39 | 2215 | N4 | kaeru | 0.0286 | n4-na-prohibitive | 危ないから、触るな。 |
| 40 | 1283 | N5 | claude | 0.0311 | n5-ni-suru | 飲み物はジュースにします。 |
| 41 | 1938 | N1 | kaeru | 0.0325 | n1-katagata | 散歩のかたがた、近所の本屋に寄った。 |
| 42 | 3899 | N5 | tatoeba | 0.0341 | n5-ichiban | 朝が、一日の中で一番きれいですよ。 |
| 43 | 8882 | N5 | tatoeba | 0.0355 | n5-mashou | この問題を解くのに5分間あげましょう。 |
| 44 | 10332 | N4 | tatoeba | 0.0358 | n4-te-oku | 妹は部屋をいつもきれいにいておく。 |
| 45 | 3067 | N4 | tatoeba | 0.0370 | n4-no-ni-purpose | 彼は裕福なのに幸せではない。 |
| 46 | 4742 | N4 | tatoeba | 0.0381 | n4-cha-dame | 長生きしたければ煙草を吸っちゃだめだよ。 |
| 47 | 2600 | N4 | tatoeba | 0.0404 | n4-zu-ni | 彼は誰にも見られずにこっそり家を出た。 |
| 48 | 9975 | N4 | tatoeba | 0.0411 | n4-kedo | 傷を付けたのは私だけど、こんなの簡単に直せる傷よ。 |
| 49 | 1134 | N3 | claude | 0.0411 | n3-kiru | 一人でピザを食べ切った。 |
| 50 | 2345 | N5 | kaeru | 0.0470 | n5-te-form-nu-bu-mu | 犬が死んで、とても悲しかったです。 |

## Junk evaluation

Overall junk rejected (verdict != accept): **97.73%** (n=1500, reject=1466, unsure=0, accept=34).

### Junk by type

| junk_type | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| bare | 214 | 99.53% | 213 | 0 | 1 |
| kana_pad | 214 | 99.53% | 213 | 0 | 1 |
| lesson_kana | 215 | 91.16% | 196 | 0 | 19 |
| repeat | 214 | 98.60% | 211 | 0 | 3 |
| salad | 215 | 99.07% | 213 | 0 | 2 |
| shuffle | 214 | 100.00% | 214 | 0 | 0 |
| truncate | 214 | 96.26% | 206 | 0 | 8 |

### Junk by level

| level | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| N5 | 413 | 98.55% | 407 | 0 | 6 |
| N4 | 428 | 97.43% | 417 | 0 | 11 |
| N3 | 350 | 96.86% | 339 | 0 | 11 |
| N2 | 216 | 98.61% | 213 | 0 | 3 |
| N1 | 93 | 96.77% | 90 | 0 | 3 |

## Release gate

| check | result | value |
|---|---|---|
| correct accepted >= 92% | PASS | 96.65% |
| wrong caught >= 85% | PASS | 96.15% |
| unsure <= 12% | PASS | 0.00% |
| right error type when caught >= 70% | PASS | 98.17% |
| N5 correct accepted >= overall - 5pp | PASS | 95.69% (overall 96.65%) |
| N5 wrong caught >= overall - 5pp | PASS | 97.62% (overall 96.15%) |
| N4 correct accepted >= overall - 5pp | PASS | 96.84% (overall 96.65%) |
| N4 wrong caught >= overall - 5pp | PASS | 97.27% (overall 96.15%) |
| N3 correct accepted >= overall - 5pp | PASS | 97.84% (overall 96.65%) |
| N3 wrong caught >= overall - 5pp | PASS | 96.17% (overall 96.15%) |
| N2 correct accepted >= overall - 5pp | PASS | 97.41% (overall 96.65%) |
| N2 wrong caught >= overall - 5pp | FAIL | 88.30% (overall 96.15%) |
| N1 correct accepted >= overall - 6pp | PASS | 95.40% (overall 96.65%) |
| N1 wrong caught >= overall - 6pp | PASS | 91.88% (overall 96.15%) |
| junk rejected >= 95% | PASS | 97.73% |

Release gate: FAIL
