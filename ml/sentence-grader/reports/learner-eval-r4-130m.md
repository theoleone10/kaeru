# Learner evaluation `r4-130m`

- Run: `r4-130m` (`130m`, `sbintuitions/modernbert-ja-130m`)
- Rows: 2526 (correct 1263, incorrect 1263); points covered: 421
- Temperature: `2.1436`; global thresholds: accept `0.4636`, reject `0.4636`

## Overall

| metric | value |
|---|---|
| correct accepted | 85.27% |
| wrong caught | 83.77% |
| unsure | 0.00% |

Learner gate (correct accepted >= 0.92): FAIL (85.27%)

## By level

| level | n | correct | wrong | correct accepted | wrong caught | unsure |
|---|---|---|---|---|---|---|
| N5 | 576 | 288 | 288 | 75.35% | 93.06% | 0.00% |
| N4 | 588 | 294 | 294 | 79.25% | 88.10% | 0.00% |
| N3 | 498 | 249 | 249 | 87.95% | 84.74% | 0.00% |
| N2 | 474 | 237 | 237 | 94.09% | 70.46% | 0.00% |
| N1 | 390 | 195 | 195 | 94.87% | 78.46% | 0.00% |

## By normalized length (chars without whitespace)

| length | n | correct | wrong | correct accepted | wrong caught | unsure |
|---|---|---|---|---|---|---|
| <=10 | 167 | 99 | 68 | 81.82% | 91.18% | 0.00% |
| 11-15 | 784 | 398 | 386 | 83.92% | 87.05% | 0.00% |
| 16-20 | 1049 | 514 | 535 | 83.07% | 86.17% | 0.00% |
| >=21 | 526 | 252 | 274 | 93.25% | 72.63% | 0.00% |

## Wrong caught by error_type

| error_type | n | wrong caught |
|---|---|---|
| connection | 454 | 87.44% |
| meaning | 90 | 73.33% |
| register | 66 | 89.39% |
| particle | 348 | 81.90% |
| lookalike | 31 | 74.19% |
| ungrammatical | 269 | 83.64% |
| unnatural | 5 | 60.00% |

## False rejects (correct rows not accepted)

| p | point | verdict | text |
|---|---|---|---|
| 0.0041 | n5-deshou | reject | 明日は晴れでしょう。 |
| 0.0054 | n5-adverbs-ku-ni | reject | 図書館では静かに話してください。 |
| 0.0056 | n3-ni-yotte | reject | 雪によって、電車がたくさん止まりました。 |
| 0.0056 | n4-bakari | reject | 昼ご飯を食べたばかりで、まだお腹がいっぱいです。 |
| 0.0063 | n5-ato-de | reject | 授業の後で、食堂へ行きます。 |
| 0.0063 | n5-conjunctions | reject | それから、友だちに会いました。 |
| 0.0069 | n4-naide | reject | 電車に乗らないで、歩いて行きました。 |
| 0.0072 | n5-te-form-u-tsu-ru | reject | ここで友だちを待って、二人で行きました。 |
| 0.0076 | n4-te-miru | reject | 先週の土曜日、駅前のラーメン屋に行ってみました。 |
| 0.0084 | n5-te-form | reject | 朝ご飯を食べて、学校へ行きました。 |
| 0.0086 | n5-no-hou-ga | reject | バスより電車のほうが速いです。 |
| 0.0086 | n4-to-iu | reject | 先生は明日、田中さんと会うと言いました。 |
| 0.0089 | n5-kara-because | reject | 明日は試験ですから、今夜勉強します。 |
| 0.0096 | n3-ni-taishite | reject | 私は早く起きるのに対して、友だちは遅く起きます。 |
| 0.0106 | n5-te-kudasai | reject | 寒いので、窓を閉めてください。 |
| 0.0109 | n5-te-form-irregular | reject | 昨日、京都に行って、お寺を見ました。 |
| 0.0113 | n5-mashita | reject | 先週、大阪へ行きました。 |
| 0.0120 | n4-kamo-shirenai | reject | 熱があるので、風邪かもしれません。 |
| 0.0124 | n5-ato-de | reject | 宿題が終わった後で、テレビを見ます。 |
| 0.0132 | n5-ga-arimasu-imasu | reject | 公園に犬がいます。 |
| 0.0133 | n4-te-iku-kuru | reject | 今日は雨なので、傘を持っていきます。 |
| 0.0135 | n4-te-choudai | reject | お母さん、りんごを一つちょうだい。 |
| 0.0140 | n3-ni-tsuite | reject | 昨日、友だちと旅行について話しました。 |
| 0.0143 | n4-toku | reject | 映画の券は昨日、買っといたよ。 |
| 0.0148 | n5-te-form-irregular | reject | 姉が来て、一緒にお茶を飲みました。 |
| 0.0149 | n5-counters | reject | みかんを四つください。 |
| 0.0152 | n5-mae-ni | reject | ご飯の前に、お茶を飲みます。 |
| 0.0157 | n3-tame-reason | reject | 熱のため、明日は欠席いたします。 |
| 0.0167 | n2-ijou | reject | 日本に引っ越すと決めた以上、日本語をしっかり勉強する。 |
| 0.0169 | n4-kedo | reject | このラーメンは高いけど、おいしいです。 |
| 0.0190 | n5-hoshii | reject | 誕生日に新しいかばんがほしいです。 |
| 0.0193 | n4-shi | reject | 雨だし、寒いし、今日は家にいます。 |
| 0.0198 | n5-name-suffixes | reject | 花ちゃんは三歳です。 |
| 0.0204 | n5-yori | reject | この町は私の町より大きいです。 |
| 0.0208 | n4-aida | reject | 電車に乗っている間、ずっと音楽を聞いていました。 |
| 0.0213 | n5-ni-target | reject | 先生に宿題を聞きました。 |
| 0.0216 | n4-kadouka | reject | 友達が来るかどうか、まだ分かりません。 |
| 0.0218 | n4-special-keigo | reject | お客様、どうぞお茶を召し上がってください。 |
| 0.0219 | n4-toku | reject | 来週までに、この本読んどいて。 |
| 0.0220 | n4-tara | reject | 明日、雨だったら、家にいます。 |
| 0.0223 | n4-morau | reject | 友達にきれいなペンをもらいました。 |
| 0.0232 | n4-te-oku | reject | 部長には、私が電話しておきます。 |
| 0.0248 | n5-name-suffixes | reject | 田中様、こちらへどうぞ。 |
| 0.0251 | n3-wari-ni | reject | このホテルは安いわりに、きれいだった。 |
| 0.0252 | n4-ga-suru | reject | さっき、外で変な声がしました。 |
| 0.0253 | n4-transitive-intransitive | reject | 風が窓を開けました。 |
| 0.0263 | n1-ni-shite | reject | この料理は、一流の料理人にして初めて作れるものだ。 |
| 0.0270 | n4-question-word-demo | reject | この町には、コンビニがどこにでもあります。 |
| 0.0275 | n4-passive | reject | 私は先生に名前を呼ばれました。 |
| 0.0276 | n4-you-ni-naru | reject | 最近、朝ごはんを食べるようになりました。 |
| 0.0284 | n4-tagaru | reject | 弟はサッカーをしたがっています。 |
| 0.0292 | n4-te-iku-kuru | reject | コンビニで牛乳を買ってきます。 |
| 0.0299 | n3-tara-dou | reject | 頭が痛いなら、薬を飲んだらどう？ |
| 0.0319 | n5-kara-made | reject | 店は十時から八時までです。 |
| 0.0320 | n4-hajimeru-owaru | reject | 昨日は一時間ぐらい歩き続けました。 |
| 0.0320 | n5-te-kara | reject | 顔を洗ってから、朝ご飯を食べます。 |
| 0.0324 | n4-sugiru | reject | コーヒーを飲みすぎないでください。 |
| 0.0326 | n2-eru-uru | reject | 来年、また物価が上がり得る。 |
| 0.0327 | n4-special-keigo | reject | 先生は明日、何時ごろいらっしゃいますか。 |
| 0.0328 | n5-dochira | reject | 車と電車と、どちらが安いですか。 |
| 0.0332 | n4-te-morau | reject | 先週、美容院で髪を切ってもらいました。 |
| 0.0334 | n3-sae | reject | 友だちはご飯さえ炊けません。 |
| 0.0334 | n5-conjunctions | reject | そして、食べ物もおいしいです。 |
| 0.0344 | n4-zutsu | reject | みんな、お菓子を二つずつ取ってください。 |
| 0.0364 | n5-no-possessive | reject | 兄の車は大きいです。 |
| 0.0391 | n3-wake-ni-wa-ikanai | reject | 忙しいから、早く帰るわけにはいかない。 |
| 0.0393 | n5-to-and | reject | 授業は月曜日と木曜日です。 |
| 0.0402 | n2-ue-de | reject | 外国語を学ぶ上で、大切なことは何ですか。 |
| 0.0406 | n4-shi | reject | 駅に近いし、静かだし、この部屋が好きです。 |
| 0.0409 | n5-ka-or | reject | 土曜日か日曜日に行きます。 |
| 0.0417 | n4-you-ni-purpose | reject | いい点が取れますように。 |
| 0.0417 | n4-aida | reject | 赤ちゃんが寝ている間に、料理をしました。 |
| 0.0432 | n5-dake | reject | りんごを一つだけください。 |
| 0.0434 | n3-no-kawari-ni | reject | 病気の同僚の代わりに、会議に出ました。 |
| 0.0447 | n3-koso | reject | 仕事が好きだからこそ、大変なんです。 |
| 0.0466 | n5-dochira | reject | りんごとみかんと、どちらが好きですか。 |
| 0.0480 | n5-o-kudasai | reject | パンを四つください。 |
| 0.0492 | n2-mono-no | reject | ホテルは安かったものの、清潔だった。 |
| 0.0501 | n5-te-form-su | reject | 電気を消して、すぐ寝ました。 |
| 0.0502 | n5-noun-modifying | reject | 先週買った本は面白いです。 |
| 0.0507 | n2-kara-suru-to | reject | 黒い雲からすると、たぶん雨が降る。 |
| 0.0507 | n2-sue-ni | reject | 何週間も考えた末に、転職することにした。 |
| 0.0507 | n3-tte-ba | reject | ねえ、聞いてってば。 |
| 0.0545 | n4-chau | reject | 早くして、電車が行っちゃうよ。 |
| 0.0564 | n2-to-iu-yori | reject | 先生は先生というより、友達みたいだ。 |
| 0.0587 | n3-dake-de-naku | reject | このカフェは安いだけでなく、静かです。 |
| 0.0597 | n4-no-wa-cleft | reject | 昨日うちに来たのは山田さんです。 |
| 0.0607 | n5-ga-subject | reject | うさぎは耳が長いです。 |
| 0.0623 | n4-honorific-o-ni-naru | reject | 社長はこの資料をお読みになりましたか。 |
| 0.0626 | n5-deshou | reject | 毎日遅くまで大変でしょう。 |
| 0.0633 | n4-nara | reject | 眠いなら、早く寝たほうがいいですよ。 |
| 0.0650 | n4-cha-dame | reject | まだケーキを食べちゃだめだよ。 |
| 0.0716 | n5-ga-but | reject | 日本語は難しいですが、楽しいです。 |
| 0.0734 | n4-teru | reject | ねえ、今何やってる？ |
| 0.0766 | n5-kara-made | reject | 昨日は十時まで勉強しました。 |
| 0.0793 | n5-de-total | reject | みかんは五つで三百円です。 |
| 0.0806 | n5-ichiban | reject | 家族で私が一番背が高いです。 |
| 0.0833 | n4-hajimeru-owaru | reject | 先月、日本語を習い始めました。 |
| 0.0847 | n5-no-one | reject | 小さいのをください。 |
| 0.1022 | n1-made-mo-nai | reject | 駅は近いから、タクシーを呼ぶまでもない。 |
| 0.1041 | n3-ni-chigainai | reject | これはクラスメートの傘に違いない。 |
| 0.1084 | n3-koto-da | reject | よく眠れないなら、寝る前にスマホを見ないことだ。 |
| 0.1127 | n4-kureru | reject | 先生が私にこの辞書をくださいました。 |
| 0.1263 | n5-ni-target | reject | 学校で先生に会いました。 |
| 0.1267 | n5-e-ni-destination | reject | 友だちが来週日本へ来ます。 |
| 0.1270 | n5-ga-arimasu-imasu | reject | 机にノートがあります。 |
| 0.1289 | n5-desu | reject | 私は歯医者です。 |
| 0.1290 | n2-to-iu-mono-da | reject | 困っている人を助けるのが、優しさというものだ。 |
| 0.1297 | n5-te-kara | reject | 家に帰ってから、すぐシャワーを浴びます。 |
| 0.1309 | n1-majiki | reject | あの議員は、議員にあるまじき嘘をついた。 |
| 0.1313 | n5-counters | reject | クラスに学生が二十人います。 |
| 0.1313 | n4-causative-passive | reject | 子どものとき、ピーマンを食べさせられました。 |
| 0.1319 | n3-rareru-honorific | reject | 部長は出かけられました。 |
| 0.1325 | n4-kureru | reject | 誕生日に、友達が手袋をくれました。 |
| 0.1365 | n2-mono-dakara | reject | ケーキがおいしかったもんだから、全部食べちゃった。 |
| 0.1412 | n4-zutsu | reject | 毎日、新しい漢字を三つずつ覚えています。 |
| 0.1428 | n4-bakari | reject | 先週、日本に来たばかりです。 |
| 0.1477 | n3-hazu-ga-nai | reject | 彼は慎重だから、会議を忘れるはずがない。 |
| 0.1545 | n3-zu | reject | 朝ごはんを食べず、仕事に行った。 |
| 0.1633 | n5-te-form | reject | ニュースを見て、すぐ寝ました。 |
| 0.1643 | n4-naide | reject | 何も食べないで学校に行きました。 |
| 0.1667 | n5-ja-arimasen | reject | 今日は日曜日じゃないです。 |
| 0.1675 | n3-kai-dai | reject | 学校は楽しいかい？ |
| 0.1687 | n5-shika-nai | reject | 財布に五百円しかありません。 |
| 0.1696 | n3-toori | reject | レシピのとおりに作った。 |
| 0.1723 | n5-to-and | reject | パンとバナナを買いました。 |
| 0.1821 | n5-ja-arimasen | reject | 私は医者じゃありません。 |
| 0.1853 | n3-kurai-degree | reject | 返信ぐらいしてよ。 |
| 0.1863 | n3-tara-dou | reject | 疲れているなら、一日休んだらどうですか。 |
| 0.1883 | n3-mono-da | reject | 初めて会う人には、あいさつをするものだ。 |
| 0.1889 | n5-ka-or | reject | 夏は北海道か沖縄に行きたいです。 |
| 0.1916 | n3-totan | reject | カレーのにおいをかいだとたん、お腹がすいた。 |
| 0.1950 | n3-tokoro-datta | reject | 間違えた電車に乗るところだった。 |
| 0.2041 | n5-de-total | reject | 二つでいくらですか。 |
| 0.2151 | n4-te-ageru | reject | 弟に本を読んであげました。 |
| 0.2255 | n5-nakute-mo-ii | reject | 部屋でスリッパをはかなくてもいいですか。 |
| 0.2294 | n3-gimi | reject | 先週から疲れ気味だ。 |
| 0.2308 | n5-da | reject | 田中さんは先生じゃないよ。 |
| 0.2348 | n5-ni-target | reject | 昨日、姉に電話しました。 |
| 0.2365 | n3-kara-ni-wa | reject | 走り始めたからには、最後まで走る。 |
| 0.2399 | n4-te-morau | reject | 友達に数学の宿題を教えてもらいました。 |
| 0.2410 | n4-nai-to-ikenai | reject | 毎日、薬を飲まなきゃ。 |
| 0.2456 | n4-me-ordinal | reject | 右から三人目が弟です。 |
| 0.2471 | n4-te-hoshii | reject | 土曜日のパーティーに、友達に来てほしいです。 |
| 0.2495 | n5-noun-modifying | reject | 姉が作ったケーキはおいしいです。 |
| 0.2543 | n4-sou-appearance | reject | あのケーキ、とてもおいしそうです。 |
| 0.2555 | n4-sou-hearsay | reject | 昨日の夜、大きな地震があったそうです。 |
| 0.2695 | n5-kara-because | reject | 雨が降っていますから、出かけません。 |
| 0.2702 | n5-conjunctions | reject | でも、ちょっと狭いです。 |
| 0.2746 | n5-no-hou-ga | reject | 私は夏のほうが好きです。 |
| 0.2789 | n5-to-and | reject | 姉と弟がいます。 |
| 0.2824 | n4-hodo-nai | reject | 今日は先週ほど暑くないです。 |
| 0.3002 | n5-kono-sono-ano | reject | どのレストランが安いですか。 |
| 0.3087 | n5-de-means | reject | フォークで食べます。 |
| 0.3221 | n3-tte | reject | 山田が、今日は行けないって。 |
| 0.3224 | n3-okage-de | reject | よく寝たおかげで、元気になりました。 |
| 0.3230 | n5-toki | reject | 小さいとき、北海道に住んでいました。 |
| 0.3339 | n5-kara-because | reject | 疲れているから、少し休みます。 |
| 0.3526 | n5-shika-nai | reject | 今朝は四時間しか寝ませんでした。 |
| 0.3555 | n5-mou-mada | reject | もうお弁当を食べました。 |
| 0.3556 | n4-koto-ni-naru | reject | 来月、結婚することになりました。 |
| 0.3615 | n5-question-word-mo | reject | 朝ご飯は何も食べませんでした。 |
| 0.3624 | n5-dake | reject | 朝は水だけ飲みます。 |
| 0.3828 | n5-desu | reject | 私の名前はユンです。 |
| 0.3951 | n4-sou-appearance | reject | 久しぶりに会った友達は、元気そうでした。 |
| 0.3960 | n4-temo | reject | 何を飲んでも、私は太りません。 |
| 0.3987 | n2-kanenai | reject | 田中さんなら、会議を忘れかねない。 |
| 0.4026 | n2-to-ieba | reject | 京都といえば、去年お寺に行ったよ。 |
| 0.4035 | n5-te-imasu | reject | 外は今、雨が降っています。 |
| 0.4088 | n4-nasai | reject | 食べる前に、手を洗いなさい。 |
| 0.4122 | n2-ageku | reject | 何人にも聞いたあげく、やっぱり迷った。 |
| 0.4123 | n2-wo-komete | reject | 母に愛を込めて、晩ご飯を作りました。 |
| 0.4142 | n3-to-shite | reject | 英語の先生としてバイトをしています。 |
| 0.4297 | n4-ageru | reject | 友達に誕生日の花束をあげました。 |
| 0.4371 | n4-special-keigo | reject | 初めまして、鈴木と申します。 |
| 0.4435 | n4-ba | reject | ちょっと安ければ、これを買います。 |
| 0.4655 | n4-sugiru | reject | 昨日はケーキを食べすぎました。 |
| 0.4769 | n2-ijou | reject | チームの一員である以上、ルールを守るべきだ。 |
| 0.4831 | n3-beki | reject | 電車の中で大きな声で話すべきではない。 |
| 0.5697 | n1-ga-saigo | reject | この電車を逃したが最後、朝まで次はない。 |
| 0.5841 | n1-nari | reject | 兄は家に帰るなり、冷蔵庫へ走った。 |
| 0.6129 | n1-to-wa | reject | 物静かな同級生が有名な歌手になるとは。 |
| 0.6341 | n1-nari-ni | reject | 小さな町には小さな町なりの魅力がある。 |
| 0.7250 | n1-to-mo-naku | reject | ラジオを聞くともなく聞きながら、料理をした。 |
| 0.7441 | n1-to-wa | reject | ロックコンサートで先生に会うとは！ |
| 0.8060 | n1-to-bakari-ni | reject | 部長は遅いぞとばかりに、腕時計を見た。 |

## Missed wrong rows (incorrect rows not rejected)

| p | point | error_type | verdict | text |
|---|---|---|---|---|
| 0.9948 | n2-nuki-de | particle | accept | たまねぎを抜きでお願いします。 |
| 0.9921 | n3-shika-nai | particle | accept | 雨がやむまでを待つしかない。 |
| 0.9920 | n4-nasai | register | accept | 正しいものを一つ選びなさいます。 |
| 0.9909 | n3-te-kara-de-nai-to | connection | accept | 先にシャワーを浴びたからでないと、プールに入れない。 |
| 0.9902 | n4-you-ni-purpose | connection | accept | 忘れませんように、書いておきます。 |
| 0.9897 | n2-ni-tomonatte | connection | accept | 台風に伴う、全便が欠航となります。 |
| 0.9895 | n2-ni-mo-kakawarazu | meaning | accept | 注意されたにもかかわらず、友達は嵐の中に出かけなかった。 |
| 0.9894 | n5-ta-hou-ga-ii | connection | accept | あまり頑張らなかったほうがいいです。 |
| 0.9891 | n5-nakereba | lookalike | accept | 今夜は洗濯をしなくてなりません。 |
| 0.9884 | n3-ni-shite-wa | meaning | accept | 金曜の夜にしては、この店は騒がしい。 |
| 0.9873 | n2-mono-nara | connection | accept | 過去に戻ったものなら、高校生活をやり直したい。 |
| 0.9871 | n2-wo-komete | ungrammatical | accept | 卒業式で、生徒たちは心を込めて歌いた。 |
| 0.9869 | n2-ni-mo-kakawarazu | meaning | accept | 大雪にもかかわらず、電車は時間どおりに走らなかった。 |
| 0.9869 | n3-ba-hodo | lookalike | accept | 使ったら使うほど、使いやすくなります。 |
| 0.9863 | n4-nai-to-ikenai | particle | accept | 明日までに、レポートが出さなくちゃいけない。 |
| 0.9863 | n2-wo-megutte | ungrammatical | accept | いくつかの都市が五輪の開催をめぐって競いた。 |
| 0.9861 | n3-muki-muke | connection | accept | これは若い女性向けな雑誌です。 |
| 0.9860 | n2-tsuide-ni | connection | accept | スーパーに行くのついでに、卵も買ってきてくれない？ |
| 0.9858 | n4-te-morau | ungrammatical | accept | すみません、シャッターを押してもらえますんか。 |
| 0.9854 | n3-ppoi | connection | accept | あいつは飽きるっぽいよね。 |
| 0.9851 | n4-to-ii | connection | accept | 明日はいい天気になったといいね。 |
| 0.9851 | n5-tsumori | meaning | accept | 夏休みに北海道へ行ったつもりです。 |
| 0.9848 | n2-kaneru | particle | accept | そのご計画を賛成しかねます。 |
| 0.9845 | n1-to-kitara | particle | accept | ルームメイトときたら、皿が全然洗わない。 |
| 0.9845 | n4-cha-dame | connection | accept | 人の日記を読んでじゃいけないよ。 |
| 0.9845 | n2-koto-dakara | particle | accept | 優しい祖母のことだから、きっと私が許してくれる。 |
| 0.9845 | n4-koto-ni-suru | particle | accept | 毎晩、十一時で寝ることにしています。 |
| 0.9839 | n2-osore-ga-aru | particle | accept | ドアを鍵をかけないと、泥棒に入られるおそれがあります。 |
| 0.9832 | n3-totan | ungrammatical | accept | 母が出ていったとたん、子どもが泣き出しだ。 |
| 0.9829 | n2-makuru | particle | accept | 祭りが踊りまくった。 |
| 0.9828 | n3-temo-kamawanai | particle | accept | カードを払っても構いませんか。 |
| 0.9828 | n3-zu | particle | accept | 一晩中、寝ずで勉強した。 |
| 0.9822 | n1-wo-yogi-naku | ungrammatical | accept | けがのため、選手は引退を余儀なくした。 |
| 0.9811 | n2-ta-tokoro-de | ungrammatical | accept | いくら文句を言いたところで、何も変わらない。 |
| 0.9810 | n3-kuse-ni | connection | accept | 新人なくせに、ボス気取りだ。 |
| 0.9809 | n4-demo-suggestion | ungrammatical | accept | 土曜日に映画でも見に行きませんでか。 |
| 0.9808 | n2-kara-to-itte | connection | accept | 静かなからといって、冷たい人とは限らない。 |
| 0.9808 | n3-janai-ka | connection | accept | そのコート、よく似合うんだじゃない？ |
| 0.9807 | n1-n-bakari | connection | accept | ゴールの瞬間、球場は揺れんばかりな歓声に包まれた。 |
| 0.9803 | n3-muki-muke | particle | accept | この山は初心者に向きだ。 |
| 0.9801 | n5-chuu | ungrammatical | accept | 昨日は一日中寒かったでした。 |
| 0.9791 | n2-ni-kakawarazu | particle | accept | 季節にかかわらず、この店を毎日開いている。 |
| 0.9789 | n2-wo-megutte | connection | accept | 新しい税金をめぐる、激しい議論が続いている。 |
| 0.9785 | n4-tokoro | meaning | accept | たった今、空港に着くところです。 |
| 0.9784 | n1-wo-kinjienai | ungrammatical | accept | 会社の嘘には怒りを禁じ得らない。 |
| 0.9772 | n1-sura | connection | accept | 隣の町すらに行ったことがない。 |
| 0.9772 | n1-bekarazu | register | accept | 寺院内で写真を撮るべからずです。 |
| 0.9762 | n1-wo-yogi-naku | particle | accept | 不況のため、工場を閉鎖を余儀なくされた。 |
| 0.9756 | n2-ni-kuwaete | ungrammatical | accept | この仕事は給料に加えて、労働時間もは短い。 |
| 0.9754 | n2-hanmen | connection | accept | 都会の生活は便利の反面、うるさい。 |
| 0.9748 | n2-nuki-de | ungrammatical | accept | 親友抜きのピクニックは、つまらなくだろう。 |
| 0.9742 | n1-zukume | particle | accept | 寮はルールをずくめだ。 |
| 0.9741 | n2-ka-no-you-ni | meaning | accept | 彼は専門家であるかのように話したが、そうだった。 |
| 0.9740 | n2-koto-ka | ungrammatical | accept | 今年、どれほど家が恋しいかったことか。 |
| 0.9738 | n1-majiki | ungrammatical | accept | 患者の秘密を話すのは、医者にあるまじきだ。 |
| 0.9738 | n2-kara-suru-to | ungrammatical | accept | ポスターからして、その映画は怖くそうだ。 |
| 0.9736 | n2-ni-hoka-naranai | particle | accept | 彼女を採用されたのは、よく準備したからにほかならない。 |
| 0.9734 | n1-sobakara | particle | accept | 庭は、掃くそばから落ち葉にいっぱいになる。 |
| 0.9730 | n1-ga-hayai-ka | meaning | accept | 先生が出て行くが早いか、生徒たちはおしゃべりを始めたい。 |
| 0.9727 | n1-wo-motte | particle | accept | 当選者はメールをもってお知らせします。 |
| 0.9724 | n4-causative | ungrammatical | accept | 子どもを公園で遊ばさせます。 |
| 0.9719 | n1-nara-dewa | meaning | accept | 小さな宿ならではの冷たいサービスがすばらしい。 |
| 0.9707 | n1-sobakara | meaning | accept | 人の名前は、聞いたそばから覚えてしまう。 |
| 0.9695 | n2-ni-hoka-naranai | connection | accept | 彼の沈黙は、罪悪感の表れるにほかならない。 |
| 0.9688 | n1-to-kitara | connection | accept | この路線だときたら、いつも遅れる。 |
| 0.9663 | n1-ga-saigo | connection | accept | 姉は電話で話し出すが最後、何時間も終わらない。 |
| 0.9660 | n1-katagata | particle | accept | ご報告かたがた、お礼が申し上げます。 |
| 0.9659 | n4-kedo | connection | accept | あの、すみませんだけど、ちょっとお願いがあります。 |
| 0.9654 | n2-you-de-wa | meaning | accept | メールが使えないようでは、この仕事は続くよ。 |
| 0.9651 | n4-te-kureru | particle | accept | 友達に駅まで乗せてくれました。 |
| 0.9650 | n1-n-bakari | particle | accept | 彼女は飛び上がらんばかりを喜んだ。 |
| 0.9645 | n3-ni-shite-mo | particle | accept | バスにしても電車にしても、一時間にかかる。 |
| 0.9644 | n2-you-de-wa | particle | accept | 五時に起きられないようでは、パン屋を働けない。 |
| 0.9640 | n1-kirai-ga-aru | particle | accept | 今の人は、携帯を頼りすぎるきらいがある。 |
| 0.9632 | n1-ni-itatte | ungrammatical | accept | うちはみんなスポーツ好きで、祖母に至っては毎朝走ってある。 |
| 0.9621 | n1-wo-oite | meaning | accept | 彼女をおいて、このプロジェクトを引っ張れる人はいる。 |
| 0.9618 | n4-humble-o-suru | connection | accept | お荷物、ご運びしましょうか。 |
| 0.9614 | n1-ni-shite | particle | accept | 家を一瞬にして燃え落ちた。 |
| 0.9611 | n2-ni-sakidatte | register | accept | 出発に先立ち、切符をご確認してください。 |
| 0.9610 | n5-mo | connection | accept | 明日もはお休みです。 |
| 0.9609 | n1-ni-taru | connection | accept | このレポートには信頼しに足るデータがある。 |
| 0.9604 | n3-tame-reason | particle | accept | 強風のため、イベントを中止になりました。 |
| 0.9603 | n4-node | particle | accept | 頭痛をするので、早く帰ってもいいですか。 |
| 0.9603 | n1-ga-saigo | meaning | accept | こたつに入ったら最後、出られる。 |
| 0.9601 | n3-toori | ungrammatical | accept | 電車は予定どおりに着きた。 |
| 0.9598 | n1-wo-kawakiri-ni | particle | accept | ツアーは、ロンドンを皮切りに各都市に回る。 |
| 0.9596 | n3-tabi-ni | particle | accept | この料理を食べるたびに、祖母が思い出す。 |
| 0.9587 | n2-kaneru | ungrammatical | accept | 割引はいたしかねますです。 |
| 0.9585 | n4-transitive-intransitive | ungrammatical | accept | ちょっと寒いので、窓を閉まってもらえますか。 |
| 0.9583 | n4-zutsu | ungrammatical | accept | 毎日、少ずつよくなっています。 |
| 0.9583 | n5-name-suffixes | unnatural | accept | 山本さんは銀行員さんです。 |
| 0.9582 | n1-to-mo-naku | ungrammatical | accept | 誰からともなく歌い出しだ。 |
| 0.9576 | n3-to-iu-noun | ungrammatical | accept | 外国で暮らしたいのという気持ちが強いです。 |
| 0.9575 | n2-bakari-ka | meaning | accept | 隣の人は手伝ってくれたばかりか、夕飯まで作ってくれなかった。 |
| 0.9570 | n2-nomi | particle | accept | この問題は学生のみならず、教師もに影響する。 |
| 0.9544 | n2-ue-de | meaning | accept | この部屋は狭い上に、家賃は安い。 |
| 0.9538 | n2-ka-no-you-ni | particle | accept | うちの猫は、自分の家であるかのようを振る舞う。 |
| 0.9531 | n2-mono-no | meaning | accept | 何年も日本語を勉強したものの、話すときはまだ緊張しない。 |
| 0.9529 | n1-zu-ni-wa-sumanai | connection | accept | 本をなくしたから、新しいのを買うでは済まない。 |
| 0.9517 | n2-mono-ka | connection | accept | あの失礼な店には、もう行くのもんか。 |
| 0.9499 | n5-question-word-mo | connection | accept | 午後はだれにも電話しました。 |
| 0.9460 | n1-to-atte | connection | accept | 人気俳優が出るのとあって、映画館は満員だった。 |
| 0.9429 | n4-to-conditional | particle | accept | この道をまっすぐ行くと、駅にあります。 |
| 0.9412 | n1-nara-iza-shirazu | meaning | accept | 週末ならいざしらず、平日の夜にこの騒音もいい。 |
| 0.9386 | n1-kara-aru | lookalike | accept | お祭りには五万人からある人が来た。 |
| 0.9374 | n2-mono-ga-aru | meaning | accept | 故郷を離れるのは、安いものがある。 |
| 0.9373 | n4-ba | ungrammatical | accept | 何をすれればいいですか。 |
| 0.9372 | n1-tomo-arou | particle | accept | 銀行ともあろうものが、お客様のお金がなくすとは。 |
| 0.9372 | n2-koto-kara | particle | accept | 猫の形をしていることから、この島を猫島と呼ばれる。 |
| 0.9369 | n2-nuki-de | connection | accept | 昼ご飯食べ抜きで、午後ずっと働いた。 |
| 0.9362 | n4-aida | connection | accept | 夏休み間、ずっと北海道にいました。 |
| 0.9356 | n2-wo-kikkake-ni | particle | accept | 京都への旅行がきっかけに、日本の歴史に興味を持った。 |
| 0.9355 | n1-de-wa-arumaishi | meaning | accept | 大人じゃあるまいし、料理くらい自分でできるよ。 |
| 0.9338 | n4-gozaimasu | connection | accept | 恐れ入りますが、本日は満席にございます。 |
| 0.9318 | n5-masu | lookalike | accept | 今夜は十一時で寝ます。 |
| 0.9316 | n3-ni-yotte | ungrammatical | accept | この絵はゴッホによって描きました。 |
| 0.9308 | n1-bekarazu | particle | accept | 校内の廊下に走るべからず。 |
| 0.9286 | n1-to-mo-naku | connection | accept | ラジオを聞いたともなく聞きながら、料理をした。 |
| 0.9255 | n2-ni-kimatte-iru | particle | accept | タクシーを歩くより速いに決まってる。 |
| 0.9246 | n3-ni-kanshite | connection | accept | 田中さんはコンピューターに関するとても詳しいです。 |
| 0.9240 | n5-to-with | ungrammatical | accept | 家族とで旅行します。 |
| 0.9238 | n2-ni-oujite | meaning | accept | 先生は生徒の名前に応じた宿題を出す。 |
| 0.9223 | n4-tame-ni | particle | accept | 医者なるために、勉強しています。 |
| 0.9212 | n5-deshita | particle | accept | 昨日は仕事を休みでした。 |
| 0.9207 | n5-goro-gurai | lookalike | accept | 家から駅まで二十分ごろかかります。 |
| 0.9179 | n1-bekarazu | connection | accept | 電気は現代生活に欠くべからずものだ。 |
| 0.9165 | n2-kko-nai | particle | accept | 今からじゃ終電を間に合いっこないよ。 |
| 0.9152 | n2-koto-dakara | meaning | accept | いつも時間を守る駅のことだから、もう着いているだろう。 |
| 0.9121 | n3-de-aru | register | accept | 私の国の首都はオタワであるよ。 |
| 0.9109 | n2-ni-hanshite | connection | accept | 親の願いに反する、彼はミュージシャンになった。 |
| 0.9061 | n3-nante | particle | accept | 月曜日がなんて、大嫌い。 |
| 0.9057 | n2-koto-wa-nai | connection | accept | 面接は、心配するのことはないよ。 |
| 0.9043 | n3-to-wa-kagiranai | ungrammatical | accept | スポーツが上手でも、教えらるとは限らない。 |
| 0.9017 | n5-question-word-ka | lookalike | accept | 日曜日は何かに行きましたか。 |
| 0.8985 | n3-koso | ungrammatical | accept | こそこちら、助かりました。 |
| 0.8979 | n2-ageku | meaning | accept | 何人にも聞いたあげく、やっと着いた。 |
| 0.8928 | n2-ni-hoka-naranai | ungrammatical | accept | この勝利は、チームの努力の結果にほかなりない。 |
| 0.8919 | n1-to-kitara | ungrammatical | accept | うちの犬ときたら、何でもかじるる。 |
| 0.8908 | n2-mono-dakara | meaning | accept | ケーキがおいしかったもんだから、全部食べてね。 |
| 0.8894 | n5-ga-but | connection | accept | あのう、すみませんですが、駅はどちらですか。 |
| 0.8830 | n4-noni | ungrammatical | accept | 友達は約束したのに、来ないでした。 |
| 0.8822 | n1-n-ga-tame | connection | accept | 理論を証明しんがため、彼女はすべてを賭けた。 |
| 0.8712 | n1-dani | connection | accept | 仕事を失うなど、想像しただに恐ろしい。 |
| 0.8709 | n2-osore-ga-aru | connection | accept | 大雪で、電車が止まるのおそれがあります。 |
| 0.8701 | n2-ge | ungrammatical | accept | 新しい生徒は、初日、不安げあった。 |
| 0.8699 | n3-ppanashi | ungrammatical | accept | 今日は一日中、座りっぱなしでだった。 |
| 0.8694 | n2-wo-chuushin-ni | particle | accept | このゲームは高校生を中心に人気にあります。 |
| 0.8654 | n4-kadouka | particle | accept | ドアで鍵をかけたかどうか、覚えていません。 |
| 0.8644 | n3-ni-yoru-to | unnatural | accept | 天気予報によると、週末は晴れです。 |
| 0.8640 | n1-dani | meaning | accept | 警備員は微動だにして立っていた。 |
| 0.8625 | n4-cha-dame | connection | accept | 川で泳いちゃだめだよ。 |
| 0.8596 | n2-ni-shite-mireba | meaning | accept | 教室にしてみれば、授業中のスマホは迷惑だ。 |
| 0.8591 | n1-te-kara-to-iu-mono | particle | accept | 田舎を引っ越してからというもの、よく眠れる。 |
| 0.8573 | n1-ni-shite | lookalike | accept | 彼女は八十歳にしては初めて文学賞を受賞した。 |
| 0.8422 | n1-to-iedomo | particle | accept | 社長といえども、会社のルールを従うべきだ。 |
| 0.8344 | n4-te-oku | particle | accept | 窓に少し開けておいてください。 |
| 0.8322 | n2-ageku | connection | accept | 友達と何時間も言い合うあげく、結論は出なかった。 |
| 0.8272 | n3-totan | connection | accept | 座るとたん、電話が鳴った。 |
| 0.8179 | n5-nai-form | connection | accept | 姉は今日は来ないだ。 |
| 0.8171 | n2-wo-tsuujite | particle | accept | アプリを通じて、恋人に知り合いました。 |
| 0.8114 | n4-passive | particle | accept | 帰り道で雨が降られました。 |
| 0.8081 | n2-bakari-ka | connection | accept | バスに乗り遅れただばかりか、雨まで降ってきた。 |
| 0.8058 | n3-wake-de-wa-nai | ungrammatical | accept | 怒っているわけじゃなくで、疲れただけです。 |
| 0.8056 | n2-zaru-wo-enai | particle | accept | 上司に頼まれたので、土曜日を働かざるを得ない。 |
| 0.8046 | n2-koto-ni | particle | accept | 驚いたことに、弟を自分の部屋を掃除した。 |
| 0.8033 | n4-nakute | particle | accept | 彼女を来なくて、さびしかったです。 |
| 0.7975 | n4-kosoado-konna | connection | accept | ずっとこんながほしかったです。 |
| 0.7938 | n2-wo-kikkake-ni | connection | accept | 友達のアドバイスをきっかけで、日本語を勉強し始めた。 |
| 0.7739 | n5-yo | ungrammatical | accept | 駅はあちらでよ。 |
| 0.7709 | n5-i-adj-past | ungrammatical | accept | 昨日はとても寒かったでした。 |
| 0.7689 | n2-dokoro-ka | connection | accept | 兄は謝りどころか、笑い出した。 |
| 0.7654 | n2-de-arou | particle | accept | 新しい駅ができると、町を訪れる人に多くなるであろう。 |
| 0.7583 | n2-nuku | ungrammatical | accept | 最後まで、一緒に頑張り抜かう。 |
| 0.7533 | n2-wo-megutte | particle | accept | 兄弟を父の家をめぐって争っている。 |
| 0.7440 | n2-ni-kakete-wa | particle | accept | 人の名前を覚えるのにかけては、自信にある。 |
| 0.7332 | n2-ni-suginai | particle | accept | その計画を、今はまだ案に過ぎない。 |
| 0.7081 | n5-adverbs-ku-ni | ungrammatical | accept | 明日は、いつもより早かく起きます。 |
| 0.6931 | n2-ni-kimatte-iru | register | accept | 寝ないと、明日は疲れるに決まってるですよ。 |
| 0.6795 | n2-ni-soui-nai | register | accept | 出火元は台所に相違ないじゃん。 |
| 0.6641 | n3-rareru-honorific | ungrammatical | accept | 東京にはいつ着きられましたか。 |
| 0.6603 | n4-me-ordinal | particle | accept | 三つ目の信号を右を曲がってください。 |
| 0.6428 | n4-zo-ze | register | accept | 今夜、ビールを飲みましょうぜ。 |
| 0.6315 | n4-special-keigo | ungrammatical | accept | 先生は明日、何時ごろいらっしゃりますか。 |
| 0.6298 | n4-you-ni-naru | ungrammatical | accept | 最近、お酒を飲まなくなりまた。 |
| 0.6283 | n2-koto-naku | ungrammatical | accept | 彼は一度も止まることなく、レースを走り終た。 |
| 0.6129 | n3-you-to-suru | connection | accept | 寝るようとしたら、友だちから電話が来ました。 |
| 0.5975 | n2-mono-ka | particle | accept | ライバルをなんか、負けるもんか。 |
| 0.5856 | n4-te-aru | connection | accept | 机の上に鍵が落ちてあります。 |
| 0.5842 | n4-kata | connection | accept | 駅へ行き方を教えてください。 |
| 0.5797 | n2-jou | connection | accept | 健康上な理由で、部活をやめました。 |
| 0.5725 | n2-wa-tomokaku | particle | accept | 世間話はさておき、本題を移りましょう。 |
| 0.5722 | n3-hodo | connection | accept | 怖くて眠れないほどな映画でした。 |
| 0.5702 | n3-no-kawari-ni | connection | accept | 今朝はコーヒー代わりにお茶を飲みました。 |
| 0.5695 | n3-te-shou-ga-nai | ungrammatical | accept | 明日が不安でたまりない。 |
| 0.5694 | n3-kakeru | particle | accept | 授業中を眠りかけた。 |
| 0.5690 | n3-to-iu-noun | connection | accept | 「走れメロス」というの本を読んでみてください。 |
| 0.5486 | n3-you-to-suru | ungrammatical | accept | 瓶を開けようとしたですが、開きませんでした。 |
| 0.5430 | n2-jou | ungrammatical | accept | 立場上、コメントでません。 |
| 0.5340 | n3-to-iu-koto | connection | accept | 電車は少し遅れるのということです。 |
| 0.5167 | n3-dake-de-naku | particle | accept | このお祭りを地元の人だけでなく、観光客にも人気です。 |
| 0.5049 | n3-tokoro-datta | particle | accept | 携帯が川に落とすところだった。 |
| 0.5018 | n5-mashouka | particle | accept | かばんに持ちましょうか。 |
| 0.4959 | n4-uchi-ni | connection | accept | 暗くなるうちに帰ろう。 |
| 0.4617 | n5-ni-suru | lookalike | accept | じゃあ、紅茶になります。 |
| 0.4562 | n5-te-wa-ikemasen | particle | accept | 授業中、ゲームにしてはいけません。 |
