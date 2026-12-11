# Learner evaluation `r2-130m`

- Run: `r2-130m` (`130m`, `sbintuitions/modernbert-ja-130m`)
- Rows: 2526 (correct 1263, incorrect 1263); points covered: 421
- Temperature: `2.5117`; global thresholds: accept `0.4343`, reject `0.4343`

## Overall

| metric | value |
|---|---|
| correct accepted | 84.64% |
| wrong caught | 80.76% |
| unsure | 0.00% |

Learner gate (correct accepted >= 0.92): FAIL (84.64%)

## By level

| level | n | correct | wrong | correct accepted | wrong caught | unsure |
|---|---|---|---|---|---|---|
| N5 | 576 | 288 | 288 | 76.04% | 90.28% | 0.00% |
| N4 | 588 | 294 | 294 | 76.19% | 87.76% | 0.00% |
| N3 | 498 | 249 | 249 | 87.15% | 80.72% | 0.00% |
| N2 | 474 | 237 | 237 | 94.09% | 75.53% | 0.00% |
| N1 | 390 | 195 | 195 | 95.38% | 62.56% | 0.00% |

## By normalized length (chars without whitespace)

| length | n | correct | wrong | correct accepted | wrong caught | unsure |
|---|---|---|---|---|---|---|
| <=10 | 167 | 99 | 68 | 85.86% | 86.76% | 0.00% |
| 11-15 | 784 | 398 | 386 | 80.65% | 82.90% | 0.00% |
| 16-20 | 1049 | 514 | 535 | 84.63% | 82.99% | 0.00% |
| >=21 | 526 | 252 | 274 | 90.48% | 71.90% | 0.00% |

## Wrong caught by error_type

| error_type | n | wrong caught |
|---|---|---|
| connection | 454 | 87.44% |
| meaning | 90 | 71.11% |
| register | 66 | 89.39% |
| particle | 348 | 69.54% |
| lookalike | 31 | 64.52% |
| ungrammatical | 269 | 87.36% |
| unnatural | 5 | 60.00% |

## False rejects (correct rows not accepted)

| p | point | verdict | text |
|---|---|---|---|
| 0.0054 | n4-ga-suru | reject | さっき、外で変な声がしました。 |
| 0.0054 | n4-to-iu | reject | 先生は明日、田中さんと会うと言いました。 |
| 0.0062 | n5-te-form-u-tsu-ru | reject | ここで友だちを待って、二人で行きました。 |
| 0.0065 | n5-conjunctions | reject | それから、友だちに会いました。 |
| 0.0069 | n4-te-iku-kuru | reject | 今日は雨なので、傘を持っていきます。 |
| 0.0075 | n3-ni-yotte | reject | 雪によって、電車がたくさん止まりました。 |
| 0.0085 | n4-bakari | reject | 昼ご飯を食べたばかりで、まだお腹がいっぱいです。 |
| 0.0088 | n3-kurai-degree | reject | 何でも食べられるくらいお腹がすいていました。 |
| 0.0096 | n4-te-choudai | reject | お母さん、りんごを一つちょうだい。 |
| 0.0104 | n4-te-kudasaimasenka | reject | この資料を確認してくださいませんか。 |
| 0.0105 | n4-bakari | reject | 先週、日本に来たばかりです。 |
| 0.0108 | n5-ga-arimasu-imasu | reject | 公園に犬がいます。 |
| 0.0109 | n3-ni-taishite | reject | 私は早く起きるのに対して、友だちは遅く起きます。 |
| 0.0114 | n4-transitive-intransitive | reject | 風が窓を開けました。 |
| 0.0117 | n5-ga-arimasu-imasu | reject | 机にノートがあります。 |
| 0.0118 | n5-yo | reject | あした、テストがありますよ。 |
| 0.0118 | n4-special-keigo | reject | お客様、どうぞお茶を召し上がってください。 |
| 0.0121 | n5-te-kudasai | reject | 寒いので、窓を閉めてください。 |
| 0.0125 | n5-te-kara | reject | 家に帰ってから、すぐシャワーを浴びます。 |
| 0.0125 | n5-ato-de | reject | 宿題が終わった後で、テレビを見ます。 |
| 0.0127 | n4-no-wa-cleft | reject | 昨日うちに来たのは山田さんです。 |
| 0.0127 | n4-aida | reject | 電車に乗っている間、ずっと音楽を聞いていました。 |
| 0.0127 | n4-causative-passive | reject | 子どものとき、ピーマンを食べさせられました。 |
| 0.0129 | n4-question-word-demo | reject | この町には、コンビニがどこにでもあります。 |
| 0.0139 | n4-imperative | reject | 先生は「静かにしろ」と言いました。 |
| 0.0140 | n4-tagaru | reject | うちの子は猫を飼いたがっています。 |
| 0.0140 | n3-totan | reject | カレーのにおいをかいだとたん、お腹がすいた。 |
| 0.0147 | n5-dake | reject | りんごを一つだけください。 |
| 0.0148 | n4-morau | reject | 友達にきれいなペンをもらいました。 |
| 0.0162 | n4-zutsu | reject | みんな、お菓子を二つずつ取ってください。 |
| 0.0163 | n5-kara-because | reject | 明日は試験ですから、今夜勉強します。 |
| 0.0168 | n5-dochira | reject | りんごとみかんと、どちらが好きですか。 |
| 0.0177 | n5-ato-de | reject | 授業の後で、食堂へ行きます。 |
| 0.0180 | n4-tara | reject | 明日、雨だったら、家にいます。 |
| 0.0185 | n3-kurai-degree | reject | おなかが痛くなるくらい笑いました。 |
| 0.0188 | n4-shi | reject | 雨だし、寒いし、今日は家にいます。 |
| 0.0191 | n4-passive | reject | 私は先生に名前を呼ばれました。 |
| 0.0194 | n4-you-ni-purpose | reject | いい点が取れますように。 |
| 0.0198 | n3-toka | reject | 山田くん、先生に怒られたとか。 |
| 0.0201 | n2-kara-suru-to | reject | 黒い雲からすると、たぶん雨が降る。 |
| 0.0224 | n5-name-suffixes | reject | 花ちゃんは三歳です。 |
| 0.0230 | n3-tte-ba | reject | ねえ、聞いてってば。 |
| 0.0235 | n4-te-miru | reject | 先週の土曜日、駅前のラーメン屋に行ってみました。 |
| 0.0242 | n4-aida | reject | 赤ちゃんが寝ている間に、料理をしました。 |
| 0.0243 | n4-te-aru | reject | 台所の壁に、新しいカレンダーが掛けてあります。 |
| 0.0243 | n5-counters | reject | みかんを四つください。 |
| 0.0258 | n5-ya-nado | reject | 冷蔵庫にりんごやチーズがあります。 |
| 0.0269 | n4-kureru | reject | 父が私に新しい自転車をくれました。 |
| 0.0283 | n5-te-imasu | reject | 外は今、雨が降っています。 |
| 0.0287 | n5-te-form | reject | ニュースを見て、すぐ寝ました。 |
| 0.0292 | n5-kara-because | reject | 疲れているから、少し休みます。 |
| 0.0297 | n4-embedded-question | reject | 会議は何時に終わるか教えてください。 |
| 0.0302 | n4-kureru | reject | 先生が私にこの辞書をくださいました。 |
| 0.0318 | n3-you-ni-iu | reject | 先生は明日辞書を持ってくるように言いました。 |
| 0.0322 | n5-toki | reject | 小さいとき、北海道に住んでいました。 |
| 0.0325 | n1-majiki | reject | あの議員は、議員にあるまじき嘘をついた。 |
| 0.0330 | n1-meku | reject | 友達のメッセージは、少し秘密めいた調子だった。 |
| 0.0330 | n4-ageru | reject | 佐藤さんは同僚に花をあげました。 |
| 0.0336 | n5-te-form-irregular | reject | 姉が来て、一緒にお茶を飲みました。 |
| 0.0346 | n5-ja-arimasen | reject | 今日は日曜日じゃないです。 |
| 0.0346 | n5-de-total | reject | みかんは五つで三百円です。 |
| 0.0353 | n4-kamo-shirenai | reject | 熱があるので、風邪かもしれません。 |
| 0.0354 | n4-te-morau | reject | 友達に数学の宿題を教えてもらいました。 |
| 0.0357 | n4-special-keigo | reject | 先生は明日、何時ごろいらっしゃいますか。 |
| 0.0373 | n4-causative | reject | 母は私に野菜を全部食べさせました。 |
| 0.0391 | n5-question-ga | reject | だれが休みですか。 |
| 0.0400 | n4-tagaru | reject | 弟はサッカーをしたがっています。 |
| 0.0401 | n4-kureru | reject | 誕生日に、友達が手袋をくれました。 |
| 0.0424 | n4-sa-particle | reject | 大丈夫さ、きっと受かるさ。 |
| 0.0459 | n5-dochira | reject | 車と電車と、どちらが安いですか。 |
| 0.0465 | n5-kara-made | reject | 昨日は十時まで勉強しました。 |
| 0.0470 | n4-te-oku | reject | 部長には、私が電話しておきます。 |
| 0.0470 | n2-mono-dakara | reject | 電車が止まったものですから、遅れてしまいました。 |
| 0.0483 | n5-counters | reject | 本を三冊買いました。 |
| 0.0487 | n4-chau | reject | 早くして、電車が行っちゃうよ。 |
| 0.0497 | n5-name-suffixes | reject | 田中様、こちらへどうぞ。 |
| 0.0500 | n5-adverbs-ku-ni | reject | 図書館では静かに話してください。 |
| 0.0501 | n1-ni-itatte | reject | 問題が一面に載るに至って、会社はやっと謝った。 |
| 0.0510 | n1-ni-shite | reject | この料理は、一流の料理人にして初めて作れるものだ。 |
| 0.0513 | n4-passive | reject | 帰り道で雨に降られました。 |
| 0.0517 | n5-to-and | reject | 姉と弟がいます。 |
| 0.0571 | n3-hodo | reject | おなかが痛くなるほど笑いました。 |
| 0.0581 | n4-demo-suggestion | reject | 土曜日に映画でも見に行きませんか。 |
| 0.0602 | n5-mou-mada | reject | もうお弁当を食べました。 |
| 0.0604 | n5-toki | reject | 寒いとき、ココアを飲みます。 |
| 0.0609 | n5-ni-target | reject | 学校で先生に会いました。 |
| 0.0631 | n3-rareru-honorific | reject | 部長は出かけられました。 |
| 0.0637 | n4-honorific-o-ni-naru | reject | 先生はさっきお帰りになりました。 |
| 0.0711 | n2-ni-shite-mireba | reject | 観光客にすれば、東京の電車は複雑だ。 |
| 0.0722 | n4-ageru | reject | 友達に誕生日の花束をあげました。 |
| 0.0772 | n3-ni-tsuite | reject | 昨日、友だちと旅行について話しました。 |
| 0.0775 | n3-to-shite | reject | 英語の先生としてバイトをしています。 |
| 0.0853 | n5-te-form-irregular | reject | 宿題をして、すぐテレビを見ました。 |
| 0.0857 | n5-no-hou-ga | reject | 私は夏のほうが好きです。 |
| 0.0875 | n4-te-iku-kuru | reject | コンビニで牛乳を買ってきます。 |
| 0.0876 | n4-naide | reject | 電車に乗らないで、歩いて行きました。 |
| 0.0879 | n5-te-imasu-state | reject | 友だちは結婚しています。 |
| 0.0927 | n4-kadouka | reject | 友達が来るかどうか、まだ分かりません。 |
| 0.0999 | n2-to-iu-yori | reject | 今日は寒いというより、凍えそうだ。 |
| 0.1018 | n4-ba | reject | 走れば、まだ間に合います。 |
| 0.1022 | n4-mama | reject | この店は十年前のままです。 |
| 0.1034 | n3-tara-dou | reject | 頭が痛いなら、薬を飲んだらどう？ |
| 0.1040 | n5-shika-nai | reject | 財布に五百円しかありません。 |
| 0.1055 | n3-tte-ba | reject | 元気だってば！ |
| 0.1069 | n4-shi | reject | 駅に近いし、静かだし、この部屋が好きです。 |
| 0.1071 | n5-mae-ni | reject | ご飯の前に、お茶を飲みます。 |
| 0.1104 | n3-sae | reject | 先生でさえ、答えを知りませんでした。 |
| 0.1128 | n5-te-form-nu-bu-mu | reject | ジュースを飲んで、休みました。 |
| 0.1135 | n5-ni-target | reject | 先生に宿題を聞きました。 |
| 0.1188 | n4-mama | reject | 電気をつけたまま寝ました。 |
| 0.1232 | n4-te-ageru | reject | 弟に本を読んであげました。 |
| 0.1269 | n5-kono-sono-ano | reject | あの女の人はだれですか。 |
| 0.1285 | n3-sae | reject | 友だちはご飯さえ炊けません。 |
| 0.1307 | n2-mai | reject | 笑うまいとしたが、笑ってしまった。 |
| 0.1308 | n5-mashita | reject | 先週、大阪へ行きました。 |
| 0.1333 | n4-te-kureru | reject | 母が私にサンドイッチを作ってくれました。 |
| 0.1358 | n5-te-form | reject | 朝ご飯を食べて、学校へ行きました。 |
| 0.1385 | n4-shi | reject | 彼は親切だし、頭もいいです。 |
| 0.1392 | n5-no-one | reject | 小さいのをください。 |
| 0.1406 | n5-de-means | reject | 電車で会社へ行きます。 |
| 0.1419 | n4-special-keigo | reject | 初めまして、鈴木と申します。 |
| 0.1467 | n5-shika-nai | reject | 今朝は四時間しか寝ませんでした。 |
| 0.1474 | n5-e-ni-destination | reject | 友だちが来週日本へ来ます。 |
| 0.1521 | n3-sei-de | reject | バスが遅れたせいで、遅刻しました。 |
| 0.1532 | n4-sou-appearance | reject | 久しぶりに会った友達は、元気そうでした。 |
| 0.1540 | n2-te-hajimete | reject | 一人で暮らしてはじめて、母の苦労がわかった。 |
| 0.1541 | n2-sue-ni | reject | 何週間も考えた末に、転職することにした。 |
| 0.1556 | n4-toku | reject | 飲み物は冷蔵庫に入れとくね。 |
| 0.1619 | n4-hajimeru-owaru | reject | 先月、日本語を習い始めました。 |
| 0.1622 | n3-wari-ni | reject | このホテルは安いわりに、きれいだった。 |
| 0.1650 | n4-hajimeru-owaru | reject | 昨日は一時間ぐらい歩き続けました。 |
| 0.1727 | n2-ni-kakete-wa | reject | 歌にかけては、クラスで友達が一番だ。 |
| 0.1790 | n5-name-suffixes | reject | 山本さんは銀行員です。 |
| 0.1829 | n5-ichiban | reject | 家族で私が一番背が高いです。 |
| 0.1856 | n5-conjunctions | reject | でも、ちょっと狭いです。 |
| 0.1943 | n3-koto-da | reject | 日本語を上手にしたいなら、本をたくさん読むことだ。 |
| 0.1965 | n2-mono-no | reject | ホテルは安かったものの、清潔だった。 |
| 0.2059 | n5-yori | reject | この町は私の町より大きいです。 |
| 0.2080 | n5-kara-because | reject | 雨が降っていますから、出かけません。 |
| 0.2084 | n4-tokoro | reject | 今、宿題をしているところです。 |
| 0.2162 | n3-tame-reason | reject | 熱のため、明日は欠席いたします。 |
| 0.2201 | n5-no-hou-ga | reject | バスより電車のほうが速いです。 |
| 0.2202 | n5-counters | reject | クラスに学生が二十人います。 |
| 0.2271 | n2-to-ieba | reject | 京都といえば、去年お寺に行ったよ。 |
| 0.2333 | n4-sugiru | reject | 昨日はケーキを食べすぎました。 |
| 0.2339 | n5-o-kudasai | reject | パンを四つください。 |
| 0.2396 | n1-dani | reject | 警備員は微動だにせず立っていた。 |
| 0.2410 | n4-te-hoshii | reject | 土曜日のパーティーに、友達に来てほしいです。 |
| 0.2428 | n5-masenka | reject | 昼ご飯を一緒に食べませんか。 |
| 0.2497 | n3-ni-shite-wa | reject | 七歳の子にしては、絵が上手だ。 |
| 0.2564 | n5-desu | reject | 私は歯医者です。 |
| 0.2582 | n3-rareru-honorific | reject | 東京にはいつ着かれましたか。 |
| 0.2617 | n3-wari-ni | reject | このスマホは大きいわりに、軽い。 |
| 0.2737 | n2-ni-kuwaete | reject | この仕事は給料に加えて、労働時間も短い。 |
| 0.2773 | n2-ijou | reject | 日本に引っ越すと決めた以上、日本語をしっかり勉強する。 |
| 0.2792 | n5-kara-made | reject | 店は十時から八時までです。 |
| 0.2824 | n3-sasete-morau | reject | 会議で私の案を説明させていただきます。 |
| 0.2835 | n4-ka-na | reject | 友達、パーティーに来るかな。 |
| 0.2842 | n1-made-mo-nai | reject | 答えは明らかだから、確かめるまでもない。 |
| 0.3018 | n5-te-kara | reject | 顔を洗ってから、朝ご飯を食べます。 |
| 0.3038 | n2-ni-kuwaete | reject | 雨に加えて、電車も遅れた。 |
| 0.3043 | n3-koto-da | reject | よく眠れないなら、寝る前にスマホを見ないことだ。 |
| 0.3048 | n5-wa-topic | reject | 私は店員です。 |
| 0.3099 | n4-zu-ni | reject | 本を見ずに答えました。 |
| 0.3276 | n5-question-word-mo | reject | 朝ご飯は何も食べませんでした。 |
| 0.3310 | n4-darou | reject | ほら、言っただろう？ |
| 0.3323 | n3-you-ni-iu | reject | 医者に甘い物を食べないように言われました。 |
| 0.3331 | n4-hazu | reject | 日曜日だから、銀行は閉まっているはずです。 |
| 0.3380 | n3-to-iu-koto | reject | 電車は少し遅れるということです。 |
| 0.3579 | n4-naide | reject | 何も食べないで学校に行きました。 |
| 0.3638 | n5-ni-iku | reject | 明日、映画を見に行きます。 |
| 0.3670 | n5-te-form-su | reject | 電気を消して、すぐ寝ました。 |
| 0.3688 | n4-dasu | reject | 道で犬が突然走り出しました。 |
| 0.3711 | n5-de-total | reject | 一人で映画を見に行きました。 |
| 0.3714 | n4-tame-ni | reject | 車を買うために、貯金しています。 |
| 0.3727 | n4-embedded-question | reject | トイレはどこにあるか知っていますか。 |
| 0.3775 | n3-tte | reject | 山田が、今日は行けないって。 |
| 0.3797 | n5-kore-sore-are | reject | これは私の傘です。 |
| 0.3806 | n3-zu | reject | 一晩中、寝ずに勉強した。 |
| 0.3855 | n5-ni-target | reject | 昨日、姉に電話しました。 |
| 0.3968 | n4-ba | reject | ちょっと安ければ、これを買います。 |
| 0.3995 | n5-te-imasu | reject | 今、テレビを見ています。 |
| 0.4022 | n1-to-mo-naku | reject | ラジオを聞くともなく聞きながら、料理をした。 |
| 0.4085 | n4-toku | reject | 来週までに、この本読んどいて。 |
| 0.4103 | n5-noun-modifying | reject | ドイツに住んでいる友だちがいます。 |
| 0.4182 | n2-to-iu-yori | reject | 先生は先生というより、友達みたいだ。 |
| 0.4184 | n4-te-ageru | reject | 祖母のかばんを持ってあげました。 |
| 0.4191 | n5-ga-subject | reject | うさぎは耳が長いです。 |
| 0.4200 | n3-janai-ka | reject | だから言ったじゃないですか。 |
| 0.4300 | n5-deshita | reject | 昨日は仕事が休みでした。 |
| 0.4325 | n3-tte | reject | ラーメンって、おいしい？ |
| 0.4399 | n3-te-shou-ga-nai | reject | 今日はとても寒くてたまらない。 |
| 0.4646 | n1-to-wa | reject | ロックコンサートで先生に会うとは！ |
| 0.4704 | n1-nari | reject | 友達は私の髪型を見るなり、笑い出した。 |

## Missed wrong rows (incorrect rows not rejected)

| p | point | error_type | verdict | text |
|---|---|---|---|---|
| 0.9977 | n1-de-wa-arumaishi | meaning | accept | 人間じゃあるまいし、休憩くらい取らせてよ。 |
| 0.9972 | n3-to-iu-noun | ungrammatical | accept | 外国で暮らしたいのという気持ちが強いです。 |
| 0.9958 | n2-mono-nara | connection | accept | 過去に戻ったものなら、高校生活をやり直したい。 |
| 0.9948 | n3-ba-hodo | lookalike | accept | 使ったら使うほど、使いやすくなります。 |
| 0.9948 | n3-ni-shite-wa | meaning | accept | 金曜の夜にしては、この店は騒がしい。 |
| 0.9946 | n1-bekarazu | register | accept | 寺院内で写真を撮るべからずです。 |
| 0.9942 | n3-ppoi | connection | accept | あいつは飽きるっぽいよね。 |
| 0.9942 | n1-zu-ni-wa-sumanai | connection | accept | 本をなくしたから、新しいのを買うでは済まない。 |
| 0.9940 | n2-ni-kimatte-iru | particle | accept | タクシーを歩くより速いに決まってる。 |
| 0.9939 | n1-kirai-ga-aru | particle | accept | 今の人は、携帯を頼りすぎるきらいがある。 |
| 0.9939 | n2-wo-megutte | connection | accept | 新しい税金をめぐる、激しい議論が続いている。 |
| 0.9939 | n2-kaneru | particle | accept | そのご計画を賛成しかねます。 |
| 0.9939 | n4-koto-ni-suru | particle | accept | 毎晩、十一時で寝ることにしています。 |
| 0.9938 | n1-wo-motte | particle | accept | 当選者はメールをもってお知らせします。 |
| 0.9938 | n2-ni-hoka-naranai | particle | accept | 彼女を採用されたのは、よく準備したからにほかならない。 |
| 0.9937 | n2-jou | ungrammatical | accept | 立場上、コメントでません。 |
| 0.9936 | n2-ni-hoka-naranai | connection | accept | 彼の沈黙は、罪悪感の表れるにほかならない。 |
| 0.9936 | n3-muki-muke | connection | accept | これは若い女性向けな雑誌です。 |
| 0.9934 | n3-te-kara-de-nai-to | connection | accept | 先にシャワーを浴びたからでないと、プールに入れない。 |
| 0.9930 | n1-wo-oite | meaning | accept | 彼女をおいて、このプロジェクトを引っ張れる人はいる。 |
| 0.9929 | n1-kiri | particle | accept | 週末は恋人を二人きりで過ごしたい。 |
| 0.9929 | n4-to-iu | particle | accept | さくらというレストランが知っていますか。 |
| 0.9928 | n4-ba | ungrammatical | accept | 何をすれればいいですか。 |
| 0.9927 | n2-you-de-wa | meaning | accept | メールが使えないようでは、この仕事は続くよ。 |
| 0.9927 | n1-ni-itatte | particle | accept | この店は、食べ物から家具に至るまでが売っている。 |
| 0.9927 | n4-node | particle | accept | 頭痛をするので、早く帰ってもいいですか。 |
| 0.9926 | n4-nasai | register | accept | 正しいものを一つ選びなさいます。 |
| 0.9925 | n3-shika-nai | particle | accept | 雨がやむまでを待つしかない。 |
| 0.9923 | n2-wo-kikkake-ni | ungrammatical | accept | 医者の忠告をきっかけに、走り始まった。 |
| 0.9922 | n2-nuki-de | particle | accept | たまねぎを抜きでお願いします。 |
| 0.9921 | n1-to-kitara | particle | accept | ルームメイトときたら、皿が全然洗わない。 |
| 0.9915 | n3-yagaru | particle | accept | 人のケーキが勝手に食べやがって！ |
| 0.9914 | n2-hanmen | connection | accept | 都会の生活は便利の反面、うるさい。 |
| 0.9911 | n5-ta-hou-ga-ii | connection | accept | あまり頑張らなかったほうがいいです。 |
| 0.9909 | n4-cha-dame | connection | accept | 川で泳いちゃだめだよ。 |
| 0.9904 | n1-ni-taru | connection | accept | このレポートには信頼しに足るデータがある。 |
| 0.9904 | n3-kuse-ni | connection | accept | 新人なくせに、ボス気取りだ。 |
| 0.9904 | n5-masen | particle | accept | 日曜日は仕事がしません。 |
| 0.9901 | n2-makuru | particle | accept | 祭りが踊りまくった。 |
| 0.9901 | n2-koto-dakara | meaning | accept | いつも時間を守る駅のことだから、もう着いているだろう。 |
| 0.9900 | n2-tsuide-ni | connection | accept | スーパーに行くのついでに、卵も買ってきてくれない？ |
| 0.9899 | n3-muki-muke | particle | accept | この山は初心者に向きだ。 |
| 0.9899 | n3-temo-kamawanai | particle | accept | カードを払っても構いませんか。 |
| 0.9899 | n1-nara-iza-shirazu | meaning | accept | 週末ならいざしらず、平日の夜にこの騒音もいい。 |
| 0.9896 | n5-mashouka | particle | accept | かばんに持ちましょうか。 |
| 0.9896 | n5-ni-suru | lookalike | accept | じゃあ、紅茶になります。 |
| 0.9896 | n1-ni-kakotsukete | connection | accept | 彼はハワイ出張するにかこつけて、休暇を楽しんだ。 |
| 0.9890 | n2-wo-kikkake-ni | particle | accept | 京都への旅行がきっかけに、日本の歴史に興味を持った。 |
| 0.9886 | n2-wo-megutte | ungrammatical | accept | いくつかの都市が五輪の開催をめぐって競いた。 |
| 0.9885 | n5-yo | ungrammatical | accept | 駅はあちらでよ。 |
| 0.9885 | n1-no-itari | particle | accept | 若気の至りで、髪が緑に染めてしまった。 |
| 0.9884 | n1-wo-yogi-naku | ungrammatical | accept | けがのため、選手は引退を余儀なくした。 |
| 0.9881 | n2-koto-kara | particle | accept | 猫の形をしていることから、この島を猫島と呼ばれる。 |
| 0.9873 | n3-ppanashi | particle | accept | ドアが開けっぱなしにしないで。 |
| 0.9871 | n5-to-with | ungrammatical | accept | 家族とで旅行します。 |
| 0.9862 | n5-te-wa-ikemasen | particle | accept | 授業中、ゲームにしてはいけません。 |
| 0.9861 | n2-koto-wa-nai | register | accept | 謝ることはありませんだよ。 |
| 0.9861 | n3-totan | ungrammatical | accept | 母が出ていったとたん、子どもが泣き出しだ。 |
| 0.9859 | n5-goro-gurai | lookalike | accept | 家から駅まで二十分ごろかかります。 |
| 0.9858 | n2-nomi | particle | accept | この問題は学生のみならず、教師もに影響する。 |
| 0.9853 | n5-ka-or | particle | accept | お茶かジュースか飲みます。 |
| 0.9848 | n1-to-areba | particle | accept | 無料のコンサートがとあれば、喜んで何時間でも並ぶ。 |
| 0.9848 | n2-ta-tokoro-de | ungrammatical | accept | いくら文句を言いたところで、何も変わらない。 |
| 0.9846 | n3-tte-ba | particle | accept | お母さんったら、また携帯が忘れたの。 |
| 0.9840 | n3-tabi-ni | particle | accept | この料理を食べるたびに、祖母が思い出す。 |
| 0.9839 | n2-wo-komete | ungrammatical | accept | 卒業式で、生徒たちは心を込めて歌いた。 |
| 0.9827 | n4-ka-na | ungrammatical | accept | バス、早く来らないかな。 |
| 0.9824 | n2-koto-dakara | connection | accept | 忘れっぽいの父のことだから、また眼鏡をなくすだろう。 |
| 0.9824 | n1-te-yamanai | particle | accept | チームの勝利が心から願ってやまない。 |
| 0.9822 | n2-nuku | particle | accept | 最後までマラソンが走り抜いた。 |
| 0.9813 | n5-masu | lookalike | accept | 今夜は十一時で寝ます。 |
| 0.9809 | n2-ageku | connection | accept | 友達と何時間も言い合うあげく、結論は出なかった。 |
| 0.9800 | n4-tara | particle | accept | もし百万円もらったら、何がしますか。 |
| 0.9797 | n2-mono-ga-aru | meaning | accept | 故郷を離れるのは、安いものがある。 |
| 0.9797 | n2-ni-sakidatte | register | accept | 出発に先立ち、切符をご確認してください。 |
| 0.9797 | n2-koto-dakara | particle | accept | 優しい祖母のことだから、きっと私が許してくれる。 |
| 0.9796 | n5-ga-subject | ungrammatical | accept | 私がはらいいます。 |
| 0.9782 | n2-ni-kimatte-iru | register | accept | 寝ないと、明日は疲れるに決まってるですよ。 |
| 0.9773 | n2-jou | connection | accept | 健康上な理由で、部活をやめました。 |
| 0.9772 | n3-tame-reason | particle | accept | 強風のため、イベントを中止になりました。 |
| 0.9768 | n2-ni-tomonatte | connection | accept | 台風に伴う、全便が欠航となります。 |
| 0.9764 | n1-ga-hayai-ka | particle | accept | 発売が始まるが早いか、チケットを売り切れた。 |
| 0.9760 | n3-de-aru | register | accept | 私の国の首都はオタワであるよ。 |
| 0.9750 | n1-to-kitara | connection | accept | この路線だときたら、いつも遅れる。 |
| 0.9743 | n5-nakereba | lookalike | accept | 今夜は洗濯をしなくてなりません。 |
| 0.9742 | n2-tsutsu | particle | accept | 夕日が楽しみつつ、浜辺を歩いた。 |
| 0.9736 | n1-ga-saigo | connection | accept | 姉は電話で話し出すが最後、何時間も終わらない。 |
| 0.9735 | n1-n-bakari | connection | accept | 子どもは今にも泣きんばかりの顔をしていた。 |
| 0.9729 | n1-ni-soku-shite | particle | accept | 学校は時代に即して校則が変えた。 |
| 0.9726 | n4-question-word-demo | particle | accept | 暇なときは、いつでもに電話してね。 |
| 0.9720 | n2-mono-no | meaning | accept | 何年も日本語を勉強したものの、話すときはまだ緊張しない。 |
| 0.9711 | n1-bekarazu | connection | accept | 電気は現代生活に欠くべからずものだ。 |
| 0.9709 | n4-volitional | connection | accept | 駅まで一緒に行きよう。 |
| 0.9694 | n3-kiru | particle | accept | 今月のデータが使い切った。 |
| 0.9693 | n1-to-atte | connection | accept | 人気俳優が出るのとあって、映画館は満員だった。 |
| 0.9690 | n1-to-mo-naku | ungrammatical | accept | 誰からともなく歌い出しだ。 |
| 0.9675 | n1-ni-shite | meaning | accept | この料理は、一流の料理人にして初めて作れないものだ。 |
| 0.9674 | n4-temo | particle | accept | 何が飲んでも、私は太りません。 |
| 0.9665 | n5-question-word-ka | lookalike | accept | 日曜日は何かに行きましたか。 |
| 0.9651 | n2-kanenai | particle | accept | 田中さんなら、会議に忘れかねない。 |
| 0.9644 | n3-wake-ni-wa-ikanai | particle | accept | 部長の誘いが断るわけにはいかない。 |
| 0.9634 | n4-nakute | particle | accept | 彼女を来なくて、さびしかったです。 |
| 0.9633 | n3-ni-taishite | ungrammatical | accept | 店員はお客様に対して丁寧な話すべきです。 |
| 0.9594 | n1-de-wa-arumaishi | meaning | accept | 大人じゃあるまいし、料理くらい自分でできるよ。 |
| 0.9582 | n3-ni-yotte | particle | accept | 値段は店によってが違います。 |
| 0.9561 | n3-hodo | connection | accept | 怖くて眠れないほどな映画でした。 |
| 0.9560 | n1-sobakara | meaning | accept | 人の名前は、聞いたそばから覚えてしまう。 |
| 0.9547 | n5-noun-modifying | particle | accept | 姉は作ったケーキはおいしいです。 |
| 0.9545 | n1-n-bakari | connection | accept | ゴールの瞬間、球場は揺れんばかりな歓声に包まれた。 |
| 0.9534 | n4-bakari | connection | accept | 買ったばかりな時計を落としました。 |
| 0.9528 | n4-kosoado-konna | connection | accept | ずっとこんながほしかったです。 |
| 0.9522 | n2-ni-hanshite | connection | accept | 親の願いに反する、彼はミュージシャンになった。 |
| 0.9520 | n5-ni-time | meaning | accept | 授業は八時間半に始まります。 |
| 0.9511 | n3-ni-yoru-to | ungrammatical | accept | ニュースによると、祭りは中止になったそうでした。 |
| 0.9482 | n4-mieru-kikoeru | connection | accept | 後ろの席だと、声が聞こえられません。 |
| 0.9466 | n2-kaneru | ungrammatical | accept | 割引はいたしかねますです。 |
| 0.9461 | n4-kosoado-konna | lookalike | accept | あんなに先生になりたいです。 |
| 0.9458 | n1-ni-itatte | ungrammatical | accept | うちはみんなスポーツ好きで、祖母に至っては毎朝走ってある。 |
| 0.9455 | n1-majiki | ungrammatical | accept | 患者の秘密を話すのは、医者にあるまじきだ。 |
| 0.9444 | n1-meku | particle | accept | 見知らぬ人は、謎めいた笑顔にしていた。 |
| 0.9438 | n1-to-mo-naku | particle | accept | どこからともなくカレーのにおいを漂ってきた。 |
| 0.9438 | n1-sura | connection | accept | 隣の町すらに行ったことがない。 |
| 0.9416 | n1-n-bakari | particle | accept | 彼女は飛び上がらんばかりを喜んだ。 |
| 0.9345 | n5-te-mo-ii | particle | accept | 中で写真に撮ってもいいですか。 |
| 0.9339 | n3-tokoro-datta | particle | accept | 携帯が川に落とすところだった。 |
| 0.9315 | n2-kara-to-itte | connection | accept | 静かなからといって、冷たい人とは限らない。 |
| 0.9308 | n1-wo-kinjienai | connection | accept | 友人の祝辞を聞いて、泣くを禁じ得なかった。 |
| 0.9293 | n5-ichiban | particle | accept | 果物では何は一番好きですか。 |
| 0.9264 | n1-sura | meaning | accept | 疲れすぎて、風呂に入ることすらできた。 |
| 0.9250 | n1-karou | connection | accept | その計画は便利かろう。 |
| 0.9241 | n1-no-itari | connection | accept | 多大なご迷惑をおかけし、恐縮するの至りでございます。 |
| 0.9225 | n1-ga-hayai-ka | meaning | accept | 先生が出て行くが早いか、生徒たちはおしゃべりを始めたい。 |
| 0.9216 | n3-you-to-suru | particle | accept | 弟は先生の話に全然聞こうとしません。 |
| 0.9189 | n1-mamire | particle | accept | 犬が泥まみれでなっていた。 |
| 0.9187 | n1-wo-kinjienai | ungrammatical | accept | 会社の嘘には怒りを禁じ得らない。 |
| 0.9185 | n5-goro-gurai | particle | accept | 一日に三時間ぐらいを勉強します。 |
| 0.9171 | n2-to-iu-yori | ungrammatical | accept | 怒っているというより、がっかりしてある。 |
| 0.9097 | n2-de-arou | particle | accept | 新しい駅ができると、町を訪れる人に多くなるであろう。 |
| 0.9089 | n4-uchi-ni | connection | accept | 暗くなるうちに帰ろう。 |
| 0.9085 | n4-hazu | connection | accept | 日曜日だから、銀行は閉まっているのはずです。 |
| 0.9076 | n1-katagata | particle | accept | ご報告かたがた、お礼が申し上げます。 |
| 0.9064 | n3-no-kawari-ni | connection | accept | 今朝はコーヒー代わりにお茶を飲みました。 |
| 0.9054 | n4-nai-to-ikenai | particle | accept | 明日までに、レポートが出さなくちゃいけない。 |
| 0.9045 | n1-ni-koshita-koto-wa-nai | particle | accept | 災害を備えて、電池は持っておくに越したことはない。 |
| 0.9031 | n4-te-oku | particle | accept | 窓に少し開けておいてください。 |
| 0.8967 | n3-saichuu | particle | accept | シャワーが浴びている最中に、ノックされた。 |
| 0.8956 | n3-ni-shite-mo | particle | accept | バスにしても電車にしても、一時間にかかる。 |
| 0.8944 | n1-wo-kawakiri-ni | particle | accept | ツアーは、ロンドンを皮切りに各都市に回る。 |
| 0.8936 | n4-humble-o-suru | connection | accept | お荷物、ご運びしましょうか。 |
| 0.8927 | n5-tsumori | meaning | accept | 夏休みに北海道へ行ったつもりです。 |
| 0.8920 | n2-ni-mo-kakawarazu | meaning | accept | 注意されたにもかかわらず、友達は嵐の中に出かけなかった。 |
| 0.8919 | n1-zu-ni-wa-sumanai | particle | accept | 大きなミスをしたのだから、部長も客を説明せずには済まない。 |
| 0.8908 | n2-ni-shite-mireba | meaning | accept | 教室にしてみれば、授業中のスマホは迷惑だ。 |
| 0.8884 | n1-kara-aru | particle | accept | 漁師は三十キロからある魚が釣り上げた。 |
| 0.8843 | n1-ni-shite | particle | accept | 家を一瞬にして燃え落ちた。 |
| 0.8827 | n4-tokoro | meaning | accept | たった今、空港に着くところです。 |
| 0.8791 | n2-ka-no-you-ni | meaning | accept | 彼は専門家であるかのように話したが、そうだった。 |
| 0.8763 | n3-ppanashi | ungrammatical | accept | 今日は一日中、座りっぱなしでだった。 |
| 0.8679 | n4-kedo | connection | accept | あの、すみませんだけど、ちょっとお願いがあります。 |
| 0.8651 | n3-te-shou-ga-nai | ungrammatical | accept | 明日が不安でたまりない。 |
| 0.8590 | n4-zutsu | ungrammatical | accept | 毎日、少ずつよくなっています。 |
| 0.8501 | n1-sobakara | particle | accept | 庭は、掃くそばから落ち葉にいっぱいになる。 |
| 0.8328 | n4-kosoado-konna | connection | accept | どんなの料理が好きですか。 |
| 0.8163 | n1-bekarazu | particle | accept | 校内の廊下に走るべからず。 |
| 0.8071 | n3-dake-de-naku | particle | accept | このお祭りを地元の人だけでなく、観光客にも人気です。 |
| 0.8020 | n2-ni-kakawarazu | particle | accept | 季節にかかわらず、この店を毎日開いている。 |
| 0.7864 | n5-question-word-mo | connection | accept | 午後はだれにも電話しました。 |
| 0.7864 | n4-te-kure | particle | accept | その本に貸してくれ。 |
| 0.7840 | n2-ni-suginai | particle | accept | その計画を、今はまだ案に過ぎない。 |
| 0.7816 | n2-kara-suru-to | ungrammatical | accept | ポスターからして、その映画は怖くそうだ。 |
| 0.7791 | n2-ni-watatte | meaning | accept | 今朝にわたって、地域全体に大雨が降った。 |
| 0.7760 | n3-ni-yoru-to | unnatural | accept | 天気予報によると、週末は晴れです。 |
| 0.7665 | n1-wo-yogi-naku | particle | accept | 不況のため、工場を閉鎖を余儀なくされた。 |
| 0.7631 | n1-tomo-arou | particle | accept | 銀行ともあろうものが、お客様のお金がなくすとは。 |
| 0.7590 | n5-mo | connection | accept | 明日もはお休みです。 |
| 0.7555 | n2-amari | particle | accept | 驚きのあまり、カップが落とした。 |
| 0.7471 | n5-de-total | lookalike | accept | 二つにいくらですか。 |
| 0.7460 | n2-ni-soui-nai | particle | accept | この手紙を同じ人からのものに相違ない。 |
| 0.7399 | n3-wake-de-wa-nai | connection | accept | スポーツが嫌いのわけではありません。 |
| 0.7372 | n2-mono-ga-aru | particle | accept | この古い歌には、心が打つものがある。 |
| 0.7319 | n1-nari-ni | particle | accept | 十代の若者にも、彼らなりの悩みにある。 |
| 0.7284 | n3-koso | ungrammatical | accept | こそこちら、助かりました。 |
| 0.7272 | n1-dani | connection | accept | 仕事を失うなど、想像しただに恐ろしい。 |
| 0.7259 | n1-wo-yoso-ni | particle | accept | 彼女はファンの期待をよそに、グループが辞めた。 |
| 0.7220 | n4-mitai | particle | accept | これ、夢にみたい。 |
| 0.7214 | n1-wo-kawakiri-ni | ungrammatical | accept | 一人の苦情を皮切りに、多くの客が文句を言い始まった。 |
| 0.7204 | n1-ga-hayai-ka | connection | accept | ドアが開きが早いか、猫が飛び出した。 |
| 0.7194 | n3-hazu-ga-nai | particle | accept | 彼は慎重だから、会議が忘れるはずがない。 |
| 0.7158 | n4-demo-suggestion | particle | accept | 暇なら、本をでも読んだらどう？ |
| 0.7100 | n3-zu | particle | accept | 一晩中、寝ずで勉強した。 |
| 0.7096 | n2-koto-ni | particle | accept | 驚いたことに、弟を自分の部屋を掃除した。 |
| 0.7092 | n1-to-bakari-ni | particle | accept | 部長は遅いぞとばかりに、腕時計が見た。 |
| 0.7036 | n1-n-ga-tame | particle | accept | 家族に養わんがため、彼は三つの仕事を掛け持ちした。 |
| 0.7000 | n1-ni-soku-shite | ungrammatical | accept | 教師は生徒のレベルに即して教えるべくだ。 |
| 0.6933 | n1-zujimai | particle | accept | 納豆が食べずじまいで日本を去った。 |
| 0.6929 | n3-gachi | particle | accept | 忙しいと、物に忘れがちだ。 |
| 0.6925 | n3-te-kara-de-nai-to | particle | accept | 予定が確認してからでないと、答えられない。 |
| 0.6809 | n3-bakari | connection | accept | 弟はゲームするばかりしています。 |
| 0.6714 | n4-hodo-nai | meaning | accept | 今日は先週ほど暑いです。 |
| 0.6628 | n2-koto-kara | particle | accept | 彼の靴をぬれていることから、雨の中を歩いたと思われる。 |
| 0.6619 | n1-ga-saigo | meaning | accept | こたつに入ったら最後、出られる。 |
| 0.6612 | n2-ni-soui-nai | register | accept | 出火元は台所に相違ないじゃん。 |
| 0.6542 | n3-wake-de-wa-nai | ungrammatical | accept | 怒っているわけじゃなくで、疲れただけです。 |
| 0.6528 | n5-nakute-mo-ii | lookalike | accept | 部屋でスリッパをはかなくてもいけませんか。 |
| 0.6524 | n1-ni-taenai | meaning | accept | 素人の絵だが、鑑賞に堪えない出来だ。 |
| 0.6505 | n3-to-iu-noun | connection | accept | 「走れメロス」というの本を読んでみてください。 |
| 0.6428 | n3-kurai-degree | particle | accept | 返信をぐらいしてよ。 |
| 0.6424 | n1-wo-mono-tomo-sezu | particle | accept | 若い女性は周囲の疑いをものともせず、会社が始めた。 |
| 0.6421 | n1-ga-saigo | particle | accept | この電車が逃したが最後、朝まで次はない。 |
| 0.6355 | n3-rareru-honorific | ungrammatical | accept | 東京にはいつ着きられましたか。 |
| 0.6338 | n1-ni-shite | lookalike | accept | 彼女は八十歳にしては初めて文学賞を受賞した。 |
| 0.6325 | n3-you-to-suru | ungrammatical | accept | 瓶を開けようとしたですが、開きませんでした。 |
| 0.6268 | n1-zukume | meaning | accept | 泥ずくめの客が、店に入ってきた。 |
| 0.6253 | n2-kara-koso | particle | accept | あなたを信じているからこそ、秘密が話すんだ。 |
| 0.6193 | n5-ni-target | particle | accept | 昨日に姉に電話しました。 |
| 0.6086 | n1-gatera | particle | accept | 朝、犬の散歩にがてら新聞を買ってきた。 |
| 0.6042 | n4-honorific-o-ni-naru | connection | accept | 社長はこの資料をご読みになりましたか。 |
| 0.5884 | n4-tame-ni | connection | accept | 車を買えるために、貯金しています。 |
| 0.5883 | n3-rashii-typical | particle | accept | お兄ちゃんにらしくしなさい。 |
| 0.5786 | n1-zukume | particle | accept | 寮はルールをずくめだ。 |
| 0.5774 | n4-yotei | meaning | accept | 授業は九時に始まった予定です。 |
| 0.5763 | n1-tomo-naru-to | particle | accept | 高校三年ともなると、本気を勉強する。 |
| 0.5762 | n3-to-shitara | connection | accept | どこにでも住めるのとしたら、どこに住む？ |
| 0.5707 | n3-hodo | ungrammatical | accept | 驚くほど簡単のテストでした。 |
| 0.5707 | n1-to-atte | particle | accept | 今年初めての雪とあって、スキー場を混んでいた。 |
| 0.5607 | n1-kiwamarinai | particle | accept | 夜中の電話は迷惑が極まりない。 |
| 0.5596 | n1-kirai-ga-aru | connection | accept | うちの上司は人の話を聞かずに決めるのきらいがある。 |
| 0.5588 | n5-question-word-mo | ungrammatical | accept | 店にだれもがいません。 |
| 0.5547 | n5-kara-made | lookalike | accept | うちから駅までに歩きます。 |
| 0.5529 | n1-made-mo-nai | particle | accept | 駅は近いから、タクシーが呼ぶまでもない。 |
| 0.5349 | n2-wo-kikkake-ni | connection | accept | 友達のアドバイスをきっかけで、日本語を勉強し始めた。 |
| 0.5200 | n4-to-ii | connection | accept | 明日はいい天気になったといいね。 |
| 0.5076 | n3-wake | particle | accept | どうりでフランス語を上手なわけですね。 |
| 0.5060 | n2-ni-hoka-naranai | ungrammatical | accept | この勝利は、チームの努力の結果にほかなりない。 |
| 0.5006 | n4-koto-ni-suru | connection | accept | 健康のために、お酒をやめるのことにしました。 |
| 0.5006 | n4-sa | particle | accept | 夏の暑さをまだ慣れません。 |
| 0.4957 | n2-wo-megutte | particle | accept | 兄弟を父の家をめぐって争っている。 |
| 0.4943 | n2-ni-oujite | meaning | accept | 先生は生徒の名前に応じた宿題を出す。 |
| 0.4898 | n4-te-kureru | particle | accept | 友達に駅まで乗せてくれました。 |
| 0.4755 | n2-dokoro-ka | connection | accept | 兄は謝りどころか、笑い出した。 |
| 0.4615 | n2-ni-mo-kakawarazu | connection | accept | 休みなにもかかわらず、父は仕事に行った。 |
| 0.4537 | n5-te-form-su | particle | accept | 借りた本に返して、帰りました。 |
| 0.4417 | n5-naru | unnatural | accept | やっと春になれました。 |
