# Evaluation `r5-130m` (PyTorch (fp32))

- Run: `r5-130m` (`130m`, `sbintuitions/modernbert-ja-130m`)
- Validation rows: 11817 (correct 5498, wrong 6319)
- Junk eval rows: 1500 (`C:\Users\theoh\coding\kaeru\ml\sentence-grader\data\junk_eval.jsonl`)
- Temperature: `2.1460`; global thresholds: accept `0.4481`, reject `0.4481`

## Overall

| metric | value |
|---|---|
| correct accepted | 98.25% |
| wrong caught | 96.72% |
| unsure | 0.00% |
| right error type when caught | 98.07% |
| junk rejected | 97.73% |

## Confusion matrix

| label \ verdict | accept | unsure | reject | total |
|---|---|---|---|---|
| correct | 5402 | 0 | 96 | 5498 |
| wrong | 207 | 0 | 6112 | 6319 |
| total | 5609 | 0 | 6208 | 11817 |

## Per-level

| level | n | correct | wrong | correct accepted | wrong caught | unsure | right error type | thresholds |
|---|---|---|---|---|---|---|---|---|
| N5 | 4042 | 1902 | 2140 | 98.79% | 96.96% | 0.00% | 98.89% | per-level |
| N4 | 3847 | 1869 | 1978 | 98.23% | 97.67% | 0.00% | 98.86% | per-level |
| N3 | 2562 | 1205 | 1357 | 98.26% | 96.98% | 0.00% | 98.48% | per-level |
| N2 | 835 | 348 | 487 | 96.84% | 93.84% | 0.00% | 94.97% | per-level |
| N1 | 531 | 174 | 357 | 95.40% | 93.00% | 0.00% | 90.96% | per-level |

## Per-source

| source | n | correct | wrong | correct accepted | wrong caught | unsure | right error type |
|---|---|---|---|---|---|---|---|
| claude | 1305 | 272 | 1033 | 92.28% | 84.70% | 0.00% | 88.57% |
| junk | 611 | 0 | 611 | n/a | 98.20% | 0.00% | 99.67% |
| kaeru | 438 | 295 | 143 | 96.27% | 98.60% | 0.00% | 99.29% |
| tatoeba | 9463 | 4931 | 4532 | 98.70% | 99.21% | 0.00% | 99.67% |

## 50 worst false-rejects

| # | row | level | source | p | point_id | text |
|---|---|---|---|---|---|---|
| 1 | 3725 | N4 | tatoeba | 0.0039 | n4-toku | それは黙っどいてくださいね。 |
| 2 | 1075 | N1 | claude | 0.0062 | n1-zujimai | 人気の店のケーキは、食べずじまいに終わった。 |
| 3 | 2901 | N4 | tatoeba | 0.0074 | n4-sou-appearance | 子どもたちはつまらなさそうだったよ。 |
| 4 | 1097 | N2 | claude | 0.0076 | n2-ni-kakawarazu | 曜日にかかわらず、店は十時に開きます。 |
| 5 | 610 | N5 | claude | 0.0078 | n5-question-word-ka | 試験の日は、来週の水曜日のどこかです。 |
| 6 | 1938 | N1 | kaeru | 0.0081 | n1-katagata | 散歩のかたがた、近所の本屋に寄った。 |
| 7 | 4900 | N5 | tatoeba | 0.0098 | n5-question-word-ka | あの人、何も言わずに突然帰っちゃったけど、何かあったのかな？ |
| 8 | 10518 | N4 | tatoeba | 0.0101 | n4-made-ni | 病気になるまで、我々は健康を当たり前のものだと思っている。 |
| 9 | 5698 | N4 | tatoeba | 0.0104 | n4-sugiru | 時早く過ぎる。 |
| 10 | 4120 | N3 | tatoeba | 0.0111 | n3-ni-kurabete | 彼の最近作の小説は以前のに比べて長足の進歩を示している。 |
| 11 | 8988 | N5 | tatoeba | 0.0123 | n5-masu | この手紙があなたの健康と幸せを見つけますように。 |
| 12 | 3693 | N5 | tatoeba | 0.0143 | n5-ato-de | どないしたん？ |
| 13 | 10647 | N3 | tatoeba | 0.0149 | n3-nakucha | 自分の直感を信じなくちゃダメだよ。 |
| 14 | 8996 | N4 | tatoeba | 0.0150 | n4-mama | この自転車は今月の初めからここに置かれたままだ。 |
| 15 | 248 | N2 | claude | 0.0161 | n2-nu | 今夜は何も食べぬので、ごはんはいりません。 |
| 16 | 1086 | N2 | claude | 0.0164 | n2-koto-dakara | 時間に厳しい父のことだから、もう駅にいるはずだ。 |
| 17 | 1937 | N1 | kaeru | 0.0168 | n1-katagata | 散歩かたがた、近所の本屋に寄った。 |
| 18 | 3633 | N5 | tatoeba | 0.0170 | n5-deshita | たいぽでした。 |
| 19 | 3262 | N4 | tatoeba | 0.0183 | n4-you-da | 彼は何事も起こらなかったのように本を読み続けた。 |
| 20 | 2821 | N3 | tatoeba | 0.0190 | n3-nakucha | 僕ら、行かなくちゃダメ？ |
| 21 | 10649 | N4 | tatoeba | 0.0199 | n4-nai-to-ikenai | 自分の直感を信じなくちゃダメだよ。 |
| 22 | 5088 | N5 | tatoeba | 0.0220 | n5-no-nominalizer | 予定を立てずに気ままに旅をするのも面白い。 |
| 23 | 7041 | N5 | tatoeba | 0.0234 | n5-deshita | 君がその計画を実行するのを難しくしているのはなんでしたか。 |
| 24 | 11567 | N5 | tatoeba | 0.0240 | n5-te-form-u-tsu-ru | 彼からはまだ何も言ってきていない。 |
| 25 | 5144 | N5 | tatoeba | 0.0296 | n5-mashita | 大きな声で話してください、聞こえませんでした。 |
| 26 | 189 | N2 | claude | 0.0299 | n2-bakari-ka | 宿題ばかりか、部屋の掃除もしてください。 |
| 27 | 6284 | N4 | tatoeba | 0.0332 | n4-tagaru | 私の兄はいつか月に行きたがっています。 |
| 28 | 2823 | N4 | tatoeba | 0.0332 | n4-nai-to-ikenai | 僕ら、行かなくちゃダメ？ |
| 29 | 5820 | N5 | tatoeba | 0.0349 | n5-question-word-mo | 私は友達のだれにも会わなかった。 |
| 30 | 1041 | N1 | claude | 0.0363 | n1-dani | 猫は窓の外を見つめたまま、微動だにしない。 |
| 31 | 2279 | N4 | kaeru | 0.0370 | n4-zutsu | 毎日漢字を五つずつ覚えます。 |
| 32 | 11698 | N3 | tatoeba | 0.0379 | n3-sae-ba | 彼らがそんなことをしさえしなかったら、僕は何とかなることができたのに。 |
| 33 | 2280 | N5 | kaeru | 0.0391 | n5-adjective-te | 姉は医者で、兄は先生です。 |
| 34 | 9054 | N4 | tatoeba | 0.0435 | n4-kamo-shirenai | この花を送ってくださったのは佐藤さんかもしれません。 |
| 35 | 1060 | N1 | claude | 0.0451 | n1-te-kara-to-iu-mono | 兄は結婚してからというもの、すっかり落ち着いた。 |
| 36 | 10724 | N3 | tatoeba | 0.0451 | n3-zurai | 鼻での呼吸はしづらいですか？ |
| 37 | 1090 | N2 | claude | 0.0517 | n2-mono-ga-aru | 毎朝五時に起きるのは、きついものがある。 |
| 38 | 9715 | N3 | tatoeba | 0.0535 | n3-hodo | 早く寝れば寝るほど、早く起きる。 |
| 39 | 10027 | N2 | tatoeba | 0.0566 | n2-mono-no | トムは散歩に出かけ、目に入ったものの写真を撮った。 |
| 40 | 2223 | N4 | kaeru | 0.0570 | n4-noni | 日曜日なのに、会社に行かなければなりません。 |
| 41 | 6268 | N5 | tatoeba | 0.0580 | n5-amari-zenzen | 私の国の食べ物はスペインのとあまり変わらない。 |
| 42 | 7025 | N4 | tatoeba | 0.0583 | n4-te-kudasaimasenka | 君が僕の言うことを信じてくれないのは、非常に残念です。 |
| 43 | 1165 | N3 | claude | 0.0610 | n3-to-tomo-ni | 卒業とともに、東京へ引っ越しました。 |
| 44 | 1048 | N1 | claude | 0.0625 | n1-majiki | 審判を怒鳴るとは、選手にあるまじき振る舞いだ。 |
| 45 | 7945 | N1 | tatoeba | 0.0627 | n1-de-are | どこであれ道路を横切る時に右左を見るというのはいいことだ。 |
| 46 | 1070 | N1 | claude | 0.0637 | n1-wo-yoso-ni | 家族の反対をよそに、兄は大学を辞めた。 |
| 47 | 5158 | N4 | tatoeba | 0.0670 | n4-te-miru | 体温を計ってみましたが、平熱でした。 |
| 48 | 2221 | N4 | kaeru | 0.0694 | n4-node | 明日は休みなので、遅くまで寝ます。 |
| 49 | 9975 | N4 | tatoeba | 0.0704 | n4-kedo | 傷を付けたのは私だけど、こんなの簡単に直せる傷よ。 |
| 50 | 7737 | N4 | tatoeba | 0.0715 | n4-mama | まま母はシンデレラをあざ笑った。 |

## Junk evaluation

Overall junk rejected (verdict != accept): **97.73%** (n=1500, reject=1466, unsure=0, accept=34).

### Junk by type

| junk_type | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| bare | 214 | 100.00% | 214 | 0 | 0 |
| kana_pad | 214 | 99.53% | 213 | 0 | 1 |
| lesson_kana | 215 | 92.56% | 199 | 0 | 16 |
| repeat | 214 | 96.73% | 207 | 0 | 7 |
| salad | 215 | 99.07% | 213 | 0 | 2 |
| shuffle | 214 | 100.00% | 214 | 0 | 0 |
| truncate | 214 | 96.26% | 206 | 0 | 8 |

### Junk by level

| level | n | junk rejected | reject | unsure | accept |
|---|---|---|---|---|---|
| N5 | 413 | 98.55% | 407 | 0 | 6 |
| N4 | 428 | 96.73% | 414 | 0 | 14 |
| N3 | 350 | 98.00% | 343 | 0 | 7 |
| N2 | 216 | 97.69% | 211 | 0 | 5 |
| N1 | 93 | 97.85% | 91 | 0 | 2 |

## Release gate

| check | result | value |
|---|---|---|
| correct accepted >= 92% | PASS | 98.25% |
| wrong caught >= 85% | PASS | 96.72% |
| unsure <= 12% | PASS | 0.00% |
| right error type when caught >= 70% | PASS | 98.07% |
| N5 correct accepted >= overall - 5pp | PASS | 98.79% (overall 98.25%) |
| N5 wrong caught >= overall - 5pp | PASS | 96.96% (overall 96.72%) |
| N4 correct accepted >= overall - 5pp | PASS | 98.23% (overall 98.25%) |
| N4 wrong caught >= overall - 5pp | PASS | 97.67% (overall 96.72%) |
| N3 correct accepted >= overall - 5pp | PASS | 98.26% (overall 98.25%) |
| N3 wrong caught >= overall - 5pp | PASS | 96.98% (overall 96.72%) |
| N2 correct accepted >= overall - 5pp | PASS | 96.84% (overall 98.25%) |
| N2 wrong caught >= overall - 5pp | PASS | 93.84% (overall 96.72%) |
| N1 correct accepted >= overall - 6pp | PASS | 95.40% (overall 98.25%) |
| N1 wrong caught >= overall - 6pp | PASS | 93.00% (overall 96.72%) |
| junk rejected >= 95% | PASS | 97.73% |

Release gate: PASS
