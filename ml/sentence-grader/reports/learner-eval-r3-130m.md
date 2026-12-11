# Learner evaluation `r3-130m`

- Run: `r3-130m` (`130m`, `sbintuitions/modernbert-ja-130m`)
- Rows: 2526 (correct 1263, incorrect 1263); points covered: 421
- Temperature: `2.3115`; global thresholds: accept `0.4903`, reject `0.4903`

## Overall

| metric | value |
|---|---|
| correct accepted | 87.65% |
| wrong caught | 77.99% |
| unsure | 0.00% |

Learner gate (correct accepted >= 0.92): FAIL (87.65%)

## By level

| level | n | correct | wrong | correct accepted | wrong caught | unsure |
|---|---|---|---|---|---|---|
| N5 | 576 | 288 | 288 | 79.51% | 88.19% | 0.00% |
| N4 | 588 | 294 | 294 | 81.63% | 84.01% | 0.00% |
| N3 | 498 | 249 | 249 | 90.36% | 80.32% | 0.00% |
| N2 | 474 | 237 | 237 | 94.94% | 66.24% | 0.00% |
| N1 | 390 | 195 | 195 | 96.41% | 65.13% | 0.00% |

## By normalized length (chars without whitespace)

| length | n | correct | wrong | correct accepted | wrong caught | unsure |
|---|---|---|---|---|---|---|
| <=10 | 167 | 99 | 68 | 85.86% | 80.88% | 0.00% |
| 11-15 | 784 | 398 | 386 | 85.93% | 81.35% | 0.00% |
| 16-20 | 1049 | 514 | 535 | 86.38% | 79.81% | 0.00% |
| >=21 | 526 | 252 | 274 | 93.65% | 68.98% | 0.00% |

## Wrong caught by error_type

| error_type | n | wrong caught |
|---|---|---|
| connection | 454 | 86.78% |
| meaning | 90 | 65.56% |
| register | 66 | 87.88% |
| particle | 348 | 63.51% |
| lookalike | 31 | 51.61% |
| ungrammatical | 269 | 86.25% |
| unnatural | 5 | 100.00% |

## False rejects (correct rows not accepted)

| p | point | verdict | text |
|---|---|---|---|
| 0.0089 | n3-ni-yotte | reject | 雪によって、電車がたくさん止まりました。 |
| 0.0089 | n5-ni-target | reject | 先生に宿題を聞きました。 |
| 0.0090 | n5-te-form | reject | 朝ご飯を食べて、学校へ行きました。 |
| 0.0114 | n4-you-ni-purpose | reject | いい点が取れますように。 |
| 0.0114 | n5-e-ni-destination | reject | 友だちが来週日本へ来ます。 |
| 0.0116 | n4-bakari | reject | 先週、日本に来たばかりです。 |
| 0.0119 | n1-made-mo-nai | reject | 駅は近いから、タクシーを呼ぶまでもない。 |
| 0.0121 | n4-te-miru | reject | 先週の土曜日、駅前のラーメン屋に行ってみました。 |
| 0.0126 | n5-mashita | reject | 先週、大阪へ行きました。 |
| 0.0136 | n5-te-kara | reject | 顔を洗ってから、朝ご飯を食べます。 |
| 0.0143 | n4-special-keigo | reject | お客様、どうぞお茶を召し上がってください。 |
| 0.0150 | n4-te-choudai | reject | お母さん、りんごを一つちょうだい。 |
| 0.0153 | n4-bakari | reject | 昼ご飯を食べたばかりで、まだお腹がいっぱいです。 |
| 0.0157 | n5-ga-arimasu-imasu | reject | 公園に犬がいます。 |
| 0.0158 | n4-te-iku-kuru | reject | 今日は雨なので、傘を持っていきます。 |
| 0.0160 | n1-made-mo-nai | reject | 答えは明らかだから、確かめるまでもない。 |
| 0.0171 | n4-te-kudasaimasenka | reject | この資料を確認してくださいませんか。 |
| 0.0185 | n5-te-form-su | reject | 電気を消して、すぐ寝ました。 |
| 0.0194 | n5-name-suffixes | reject | 花ちゃんは三歳です。 |
| 0.0206 | n5-te-form | reject | ニュースを見て、すぐ寝ました。 |
| 0.0223 | n5-to-with | reject | 友だちとアニメを見ました。 |
| 0.0234 | n3-ni-taishite | reject | 私は早く起きるのに対して、友だちは遅く起きます。 |
| 0.0238 | n3-kurai-degree | reject | 何でも食べられるくらいお腹がすいていました。 |
| 0.0249 | n3-totan | reject | カレーのにおいをかいだとたん、お腹がすいた。 |
| 0.0252 | n5-no-hou-ga | reject | バスより電車のほうが速いです。 |
| 0.0253 | n3-toori | reject | テストは思ったとおり難しかった。 |
| 0.0253 | n5-te-kara | reject | 家に帰ってから、すぐシャワーを浴びます。 |
| 0.0255 | n5-ni-target | reject | 学校で先生に会いました。 |
| 0.0259 | n5-question-ga | reject | だれが休みですか。 |
| 0.0276 | n4-aida | reject | 赤ちゃんが寝ている間に、料理をしました。 |
| 0.0278 | n4-kamo-shirenai | reject | 熱があるので、風邪かもしれません。 |
| 0.0282 | n4-special-keigo | reject | 先生は明日、何時ごろいらっしゃいますか。 |
| 0.0287 | n5-conjunctions | reject | それから、友だちに会いました。 |
| 0.0293 | n2-eru-uru | reject | 来年、また物価が上がり得る。 |
| 0.0296 | n3-sei-de | reject | バスが遅れたせいで、遅刻しました。 |
| 0.0297 | n4-you-ni-naru | reject | 最近、朝ごはんを食べるようになりました。 |
| 0.0303 | n4-transitive-intransitive | reject | 風が窓を開けました。 |
| 0.0303 | n4-chau | reject | 早くして、電車が行っちゃうよ。 |
| 0.0315 | n4-zutsu | reject | みんな、お菓子を二つずつ取ってください。 |
| 0.0316 | n4-naide | reject | 電車に乗らないで、歩いて行きました。 |
| 0.0316 | n5-kara-because | reject | 明日は試験ですから、今夜勉強します。 |
| 0.0318 | n2-ni-kuwaete | reject | この仕事は給料に加えて、労働時間も短い。 |
| 0.0322 | n5-toki | reject | 寒いとき、ココアを飲みます。 |
| 0.0326 | n1-nari | reject | 兄は家に帰るなり、冷蔵庫へ走った。 |
| 0.0332 | n5-ta-hou-ga-ii | reject | 薬を飲んで、休んだほうがいいですよ。 |
| 0.0337 | n5-te-form-nu-bu-mu | reject | ジュースを飲んで、休みました。 |
| 0.0381 | n5-mou-mada | reject | もうお弁当を食べました。 |
| 0.0439 | n5-dochira | reject | 車と電車と、どちらが安いですか。 |
| 0.0444 | n5-te-kudasai | reject | 寒いので、窓を閉めてください。 |
| 0.0448 | n5-te-imasu | reject | 外は今、雨が降っています。 |
| 0.0460 | n4-toku | reject | 飲み物は冷蔵庫に入れとくね。 |
| 0.0465 | n5-kara-because | reject | 疲れているから、少し休みます。 |
| 0.0486 | n2-jou | reject | 経験上、朝が一番勉強しやすい。 |
| 0.0493 | n5-kara-made | reject | 昨日は十時まで勉強しました。 |
| 0.0504 | n5-de-total | reject | 一人で映画を見に行きました。 |
| 0.0544 | n3-tara-dou | reject | 頭が痛いなら、薬を飲んだらどう？ |
| 0.0554 | n4-question-word-demo | reject | この町には、コンビニがどこにでもあります。 |
| 0.0564 | n5-desu | reject | 私は歯医者です。 |
| 0.0573 | n5-ni-target | reject | 昨日、姉に電話しました。 |
| 0.0584 | n4-kedo | reject | あの、すみませんけど、ちょっとお願いがあります。 |
| 0.0602 | n4-embedded-question | reject | 会議は何時に終わるか教えてください。 |
| 0.0606 | n2-mai | reject | 笑うまいとしたが、笑ってしまった。 |
| 0.0610 | n3-kurai-degree | reject | おなかが痛くなるくらい笑いました。 |
| 0.0618 | n4-hajimeru-owaru | reject | 先月、日本語を習い始めました。 |
| 0.0650 | n3-okage-de | reject | よく寝たおかげで、元気になりました。 |
| 0.0670 | n5-te-form-irregular | reject | 宿題をして、すぐテレビを見ました。 |
| 0.0677 | n3-sae | reject | 友だちはご飯さえ炊けません。 |
| 0.0705 | n4-tara | reject | 明日、雨だったら、家にいます。 |
| 0.0707 | n2-te-hajimete | reject | 一人で暮らしてはじめて、母の苦労がわかった。 |
| 0.0732 | n4-te-oku | reject | 部長には、私が電話しておきます。 |
| 0.0746 | n4-toku | reject | 来週までに、この本読んどいて。 |
| 0.0764 | n4-aida | reject | 電車に乗っている間、ずっと音楽を聞いていました。 |
| 0.0819 | n4-to-iu | reject | 先生は明日、田中さんと会うと言いました。 |
| 0.0838 | n5-deshou | reject | 明日は晴れでしょう。 |
| 0.0850 | n5-ga-but | reject | 日本語は難しいですが、楽しいです。 |
| 0.0861 | n5-de-means | reject | フォークで食べます。 |
| 0.0875 | n4-causative-passive | reject | 子どものとき、ピーマンを食べさせられました。 |
| 0.0883 | n4-te-morau | reject | 先週、美容院で髪を切ってもらいました。 |
| 0.0894 | n5-name-suffixes | reject | 田中様、こちらへどうぞ。 |
| 0.0953 | n5-mae-ni | reject | ご飯の前に、お茶を飲みます。 |
| 0.0967 | n4-kadouka | reject | 友達が来るかどうか、まだ分かりません。 |
| 0.1010 | n3-mono-da | reject | 初めて会う人には、あいさつをするものだ。 |
| 0.1024 | n3-hodo | reject | おなかが痛くなるほど笑いました。 |
| 0.1063 | n4-no-wa-cleft | reject | 昨日うちに来たのは山田さんです。 |
| 0.1063 | n3-tte-ba | reject | ねえ、聞いてってば。 |
| 0.1161 | n5-de-means | reject | 電車で会社へ行きます。 |
| 0.1165 | n5-ja-arimasen | reject | 今日は日曜日じゃないです。 |
| 0.1195 | n5-dake | reject | 朝は水だけ飲みます。 |
| 0.1229 | n3-koso | reject | 仕事が好きだからこそ、大変なんです。 |
| 0.1267 | n4-hajimeru-owaru | reject | 昨日は一時間ぐらい歩き続けました。 |
| 0.1284 | n4-embedded-question | reject | トイレはどこにあるか知っていますか。 |
| 0.1304 | n4-te-morau | reject | 友達に数学の宿題を教えてもらいました。 |
| 0.1338 | n5-te-form-irregular | reject | 姉が来て、一緒にお茶を飲みました。 |
| 0.1359 | n1-dani | reject | 警備員は微動だにせず立っていた。 |
| 0.1428 | n5-noun-modifying | reject | 先週買った本は面白いです。 |
| 0.1533 | n3-tte | reject | 山田が、今日は行けないって。 |
| 0.1563 | n5-yori | reject | この町は私の町より大きいです。 |
| 0.1578 | n3-you-to-suru | reject | 寝ようとしたら、友だちから電話が来ました。 |
| 0.1637 | n4-te-ageru | reject | 弟に本を読んであげました。 |
| 0.1654 | n2-to-ieba | reject | 京都といえば、去年お寺に行ったよ。 |
| 0.1698 | n5-dake | reject | りんごを一つだけください。 |
| 0.1780 | n5-no-one | reject | 小さいのをください。 |
| 0.1794 | n5-wa-topic | reject | 私は店員です。 |
| 0.1921 | n4-teru | reject | ねえ、今何やってる？ |
| 0.1934 | n3-ni-tsuite | reject | 昨日、友だちと旅行について話しました。 |
| 0.2022 | n4-morau | reject | 友達にきれいなペンをもらいました。 |
| 0.2043 | n5-toki | reject | 時間があるとき、散歩します。 |
| 0.2107 | n3-tokoro-datta | reject | 間違えた電車に乗るところだった。 |
| 0.2156 | n4-kedo | reject | このラーメンは高いけど、おいしいです。 |
| 0.2184 | n4-kata | reject | 駅への行き方を教えてください。 |
| 0.2292 | n3-you-to-suru | reject | 瓶を開けようとしましたが、開きませんでした。 |
| 0.2367 | n5-no-hou-ga | reject | 私は夏のほうが好きです。 |
| 0.2399 | n3-no-kawari-ni | reject | 病気の同僚の代わりに、会議に出ました。 |
| 0.2566 | n1-wo-motte | reject | 当選者にはメールをもってお知らせします。 |
| 0.2807 | n5-te-form-u-tsu-ru | reject | ここで友だちを待って、二人で行きました。 |
| 0.2826 | n5-shika-nai | reject | 今朝は四時間しか寝ませんでした。 |
| 0.2831 | n5-dochira | reject | りんごとみかんと、どちらが好きですか。 |
| 0.2935 | n4-temo | reject | 何を飲んでも、私は太りません。 |
| 0.3031 | n5-toki | reject | 小さいとき、北海道に住んでいました。 |
| 0.3083 | n4-na-naa | reject | 夏休みに日本へ行きたいなあ。 |
| 0.3223 | n4-cha-dame | reject | まだケーキを食べちゃだめだよ。 |
| 0.3328 | n4-mama | reject | 電気をつけたまま寝ました。 |
| 0.3385 | n4-mama | reject | この店は十年前のままです。 |
| 0.3463 | n4-koto-ni-naru | reject | 来月、結婚することになりました。 |
| 0.3498 | n5-deshou | reject | 毎日遅くまで大変でしょう。 |
| 0.3565 | n4-koto-ni-naru | reject | この教室では、日本語だけで話すことになっています。 |
| 0.3604 | n2-dokoro-ka | reject | やせるどころか、三キロも太った。 |
| 0.3628 | n5-ka-or | reject | 土曜日か日曜日に行きます。 |
| 0.3646 | n2-mono-no | reject | ホテルは安かったものの、清潔だった。 |
| 0.3655 | n4-zutsu | reject | 毎日、新しい漢字を三つずつ覚えています。 |
| 0.3716 | n5-ka-or | reject | 夏は北海道か沖縄に行きたいです。 |
| 0.3760 | n4-tagaru | reject | 弟はサッカーをしたがっています。 |
| 0.3826 | n4-ga-suru | reject | さっき、外で変な声がしました。 |
| 0.3844 | n4-te-iku-kuru | reject | コンビニで牛乳を買ってきます。 |
| 0.3885 | n5-adverbs-ku-ni | reject | 明日は、いつもより早く起きます。 |
| 0.3967 | n4-shi | reject | 雨だし、寒いし、今日は家にいます。 |
| 0.4037 | n5-de-place | reject | 学校で日本語を勉強します。 |
| 0.4105 | n4-mitai | reject | 外、雨降ってるみたい。 |
| 0.4112 | n4-me-ordinal | reject | 右から三人目が弟です。 |
| 0.4260 | n4-uchi-ni | reject | 熱いうちに飲んでください。 |
| 0.4292 | n5-desu | reject | 私の名前はユンです。 |
| 0.4297 | n5-ato-de | reject | 宿題が終わった後で、テレビを見ます。 |
| 0.4336 | n3-zu | reject | 朝ごはんを食べず、仕事に行った。 |
| 0.4434 | n2-nuki-de | reject | 昼ご飯抜きで、午後ずっと働いた。 |
| 0.4457 | n3-tte | reject | ラーメンって、おいしい？ |
| 0.4461 | n5-o-kudasai | reject | パンを四つください。 |
| 0.4555 | n5-ga-subject | reject | うさぎは耳が長いです。 |
| 0.4561 | n5-de-total | reject | みかんは五つで三百円です。 |
| 0.4587 | n4-causative | reject | 母は私に野菜を全部食べさせました。 |
| 0.4738 | n3-koto-da | reject | よく眠れないなら、寝る前にスマホを見ないことだ。 |
| 0.4867 | n3-kara-ni-wa | reject | 日本に行くからには、いろいろ食べたい。 |
| 0.4992 | n2-hanmen | reject | 今の仕事は面白い反面、とても疲れる。 |
| 0.5094 | n2-you-de-wa | reject | 少し歩いて疲れるようでは、富士山には登れない。 |
| 0.5143 | n1-majiki | reject | あの議員は、議員にあるまじき嘘をついた。 |
| 0.5783 | n2-ue-de | reject | この部屋は狭い上に、家賃も高い。 |
| 0.5918 | n1-no-itari | reject | 本日お招きいただき、光栄の至りです。 |

## Missed wrong rows (incorrect rows not rejected)

| p | point | error_type | verdict | text |
|---|---|---|---|---|
| 0.9957 | n2-nuki-de | particle | accept | たまねぎを抜きでお願いします。 |
| 0.9951 | n2-ni-kakawarazu | particle | accept | 季節にかかわらず、この店を毎日開いている。 |
| 0.9950 | n2-ni-hoka-naranai | particle | accept | 彼女を採用されたのは、よく準備したからにほかならない。 |
| 0.9940 | n1-wo-kawakiri-ni | particle | accept | ツアーは、ロンドンを皮切りに各都市に回る。 |
| 0.9936 | n3-dake-de-naku | particle | accept | このお祭りを地元の人だけでなく、観光客にも人気です。 |
| 0.9931 | n1-ni-itatte | particle | accept | この店は、食べ物から家具に至るまでが売っている。 |
| 0.9929 | n1-wo-yogi-naku | particle | accept | 不況のため、工場を閉鎖を余儀なくされた。 |
| 0.9929 | n3-te-kara-de-nai-to | connection | accept | 先にシャワーを浴びたからでないと、プールに入れない。 |
| 0.9921 | n1-to-kitara | particle | accept | ルームメイトときたら、皿が全然洗わない。 |
| 0.9920 | n1-beku | ungrammatical | accept | 警察は行方不明の子どもを見つけるべく、捜索を始まった。 |
| 0.9920 | n1-wo-yogi-naku | ungrammatical | accept | けがのため、選手は引退を余儀なくした。 |
| 0.9918 | n2-wo-komete | ungrammatical | accept | 卒業式で、生徒たちは心を込めて歌いた。 |
| 0.9917 | n5-ta-hou-ga-ii | connection | accept | あまり頑張らなかったほうがいいです。 |
| 0.9916 | n2-ni-shite-mireba | meaning | accept | 教室にしてみれば、授業中のスマホは迷惑だ。 |
| 0.9916 | n1-ni-taru | connection | accept | このレポートには信頼しに足るデータがある。 |
| 0.9916 | n5-nakereba | lookalike | accept | 今夜は洗濯をしなくてなりません。 |
| 0.9914 | n4-kosoado-konna | connection | accept | ずっとこんながほしかったです。 |
| 0.9913 | n2-ni-soui-nai | particle | accept | この手紙を同じ人からのものに相違ない。 |
| 0.9913 | n4-nasai | register | accept | 正しいものを一つ選びなさいます。 |
| 0.9911 | n3-ni-kanshite | connection | accept | 田中さんはコンピューターに関するとても詳しいです。 |
| 0.9906 | n3-muki-muke | connection | accept | これは若い女性向けな雑誌です。 |
| 0.9905 | n2-you-de-wa | meaning | accept | メールが使えないようでは、この仕事は続くよ。 |
| 0.9905 | n5-masen | particle | accept | 日曜日は仕事がしません。 |
| 0.9901 | n2-ka-no-you-ni | meaning | accept | 彼は専門家であるかのように話したが、そうだった。 |
| 0.9899 | n2-wo-megutte | connection | accept | 新しい税金をめぐる、激しい議論が続いている。 |
| 0.9898 | n3-muki-muke | particle | accept | この山は初心者に向きだ。 |
| 0.9898 | n1-de-are | particle | accept | 平日であれ週末であれ、その店をいつも混んでいる。 |
| 0.9897 | n2-wo-megutte | ungrammatical | accept | いくつかの都市が五輪の開催をめぐって競いた。 |
| 0.9897 | n2-mono-nara | connection | accept | 過去に戻ったものなら、高校生活をやり直したい。 |
| 0.9896 | n3-ni-shite-mo | particle | accept | バスにしても電車にしても、一時間にかかる。 |
| 0.9895 | n1-ga-hayai-ka | meaning | accept | 先生が出て行くが早いか、生徒たちはおしゃべりを始めたい。 |
| 0.9895 | n2-wo-kikkake-ni | particle | accept | 京都への旅行がきっかけに、日本の歴史に興味を持った。 |
| 0.9895 | n2-nuki-de | ungrammatical | accept | 親友抜きのピクニックは、つまらなくだろう。 |
| 0.9895 | n2-makuru | particle | accept | 祭りが踊りまくった。 |
| 0.9895 | n1-wo-oite | meaning | accept | 彼女をおいて、このプロジェクトを引っ張れる人はいる。 |
| 0.9893 | n1-nara-dewa | meaning | accept | 小さな宿ならではの冷たいサービスがすばらしい。 |
| 0.9891 | n1-n-bakari | particle | accept | 彼女は飛び上がらんばかりを喜んだ。 |
| 0.9890 | n3-shika-nai | particle | accept | 雨がやむまでを待つしかない。 |
| 0.9889 | n1-ga-hayai-ka | particle | accept | 発売が始まるが早いか、チケットを売り切れた。 |
| 0.9888 | n1-wo-kinjienai | ungrammatical | accept | 会社の嘘には怒りを禁じ得らない。 |
| 0.9888 | n1-to-kitara | connection | accept | この路線だときたら、いつも遅れる。 |
| 0.9887 | n1-nara-dewa | particle | accept | これを私の町ならではのお祭りだ。 |
| 0.9885 | n2-koto-dakara | particle | accept | 優しい祖母のことだから、きっと私が許してくれる。 |
| 0.9884 | n5-te-mo-ii | particle | accept | 中で写真に撮ってもいいですか。 |
| 0.9883 | n2-ni-kimatte-iru | particle | accept | タクシーを歩くより速いに決まってる。 |
| 0.9877 | n2-ni-suginai | particle | accept | その計画を、今はまだ案に過ぎない。 |
| 0.9874 | n2-kaneru | particle | accept | そのご計画を賛成しかねます。 |
| 0.9870 | n1-ga-saigo | connection | accept | 姉は電話で話し出すが最後、何時間も終わらない。 |
| 0.9870 | n2-mono-ka | connection | accept | あの失礼な店には、もう行くのもんか。 |
| 0.9868 | n1-to-mo-naku | particle | accept | どこからともなくカレーのにおいを漂ってきた。 |
| 0.9867 | n1-to-iedomo | particle | accept | 休日とはいえ、仕事がしなければならない。 |
| 0.9865 | n2-nuku | particle | accept | 最後までマラソンが走り抜いた。 |
| 0.9864 | n1-kirai-ga-aru | particle | accept | 今の人は、携帯を頼りすぎるきらいがある。 |
| 0.9858 | n2-ka-no-you-ni | particle | accept | うちの猫は、自分の家であるかのようを振る舞う。 |
| 0.9858 | n1-to-atte | particle | accept | 今年初めての雪とあって、スキー場を混んでいた。 |
| 0.9858 | n3-temo-kamawanai | particle | accept | カードを払っても構いませんか。 |
| 0.9856 | n2-tsutsu | particle | accept | 夕日が楽しみつつ、浜辺を歩いた。 |
| 0.9856 | n5-noun-modifying | particle | accept | 姉は作ったケーキはおいしいです。 |
| 0.9855 | n1-ni-shite | meaning | accept | この料理は、一流の料理人にして初めて作れないものだ。 |
| 0.9853 | n4-mieru-kikoeru | connection | accept | 後ろの席だと、声が聞こえられません。 |
| 0.9852 | n5-te-wa-ikemasen | particle | accept | 授業中、ゲームにしてはいけません。 |
| 0.9850 | n1-nara-iza-shirazu | meaning | accept | 週末ならいざしらず、平日の夜にこの騒音もいい。 |
| 0.9848 | n2-ni-watatte | meaning | accept | 今朝にわたって、地域全体に大雨が降った。 |
| 0.9846 | n2-hanmen | connection | accept | 都会の生活は便利の反面、うるさい。 |
| 0.9845 | n1-n-bakari | connection | accept | ゴールの瞬間、球場は揺れんばかりな歓声に包まれた。 |
| 0.9842 | n3-totan | ungrammatical | accept | 母が出ていったとたん、子どもが泣き出しだ。 |
| 0.9841 | n2-ni-tomonatte | connection | accept | 台風に伴う、全便が欠航となります。 |
| 0.9840 | n1-ni-taenai | meaning | accept | 素人の絵だが、鑑賞に堪えない出来だ。 |
| 0.9838 | n4-cha-dame | connection | accept | 川で泳いちゃだめだよ。 |
| 0.9834 | n2-mono-ga-aru | particle | accept | この古い歌には、心が打つものがある。 |
| 0.9834 | n2-nomi | particle | accept | 写真は、ロビーにのみ撮影できます。 |
| 0.9832 | n3-ba-hodo | lookalike | accept | 使ったら使うほど、使いやすくなります。 |
| 0.9831 | n1-ni-itatte | ungrammatical | accept | うちはみんなスポーツ好きで、祖母に至っては毎朝走ってある。 |
| 0.9831 | n4-kosoado-konna | lookalike | accept | あんなに先生になりたいです。 |
| 0.9829 | n2-wo-chuushin-ni | particle | accept | このゲームは高校生を中心に人気にあります。 |
| 0.9827 | n2-ni-soui-nai | register | accept | 出火元は台所に相違ないじゃん。 |
| 0.9826 | n4-kedo | connection | accept | あの、すみませんだけど、ちょっとお願いがあります。 |
| 0.9824 | n5-deshita | particle | accept | 昨日は仕事を休みでした。 |
| 0.9821 | n5-ni-suru | lookalike | accept | じゃあ、紅茶になります。 |
| 0.9820 | n4-node | particle | accept | 頭痛をするので、早く帰ってもいいですか。 |
| 0.9819 | n5-mashouka | particle | accept | かばんに持ちましょうか。 |
| 0.9810 | n4-ka-na | ungrammatical | accept | バス、早く来らないかな。 |
| 0.9808 | n4-humble-o-suru | connection | accept | お荷物、ご運びしましょうか。 |
| 0.9808 | n1-to-mo-naku | ungrammatical | accept | 誰からともなく歌い出しだ。 |
| 0.9808 | n3-ppoi | connection | accept | あいつは飽きるっぽいよね。 |
| 0.9808 | n4-causative | ungrammatical | accept | 子どもを公園で遊ばさせます。 |
| 0.9806 | n3-kuse-ni | connection | accept | 新人なくせに、ボス気取りだ。 |
| 0.9802 | n5-tsumori | meaning | accept | 夏休みに北海道へ行ったつもりです。 |
| 0.9801 | n2-ni-kakete-wa | particle | accept | 人の名前を覚えるのにかけては、自信にある。 |
| 0.9800 | n3-de-aru | register | accept | 私の国の首都はオタワであるよ。 |
| 0.9797 | n2-ni-sakidatte | register | accept | 出発に先立ち、切符をご確認してください。 |
| 0.9796 | n1-ga-hayai-ka | connection | accept | ドアが開きが早いか、猫が飛び出した。 |
| 0.9791 | n3-ni-shite-wa | meaning | accept | 金曜の夜にしては、この店は騒がしい。 |
| 0.9772 | n4-nai-to-ikenai | particle | accept | 明日までに、レポートが出さなくちゃいけない。 |
| 0.9771 | n2-koto-wa-nai | connection | accept | 面接は、心配するのことはないよ。 |
| 0.9771 | n1-to-atte | connection | accept | 人気俳優が出るのとあって、映画館は満員だった。 |
| 0.9770 | n1-kara-aru | lookalike | accept | 有名な画家の絵は一千万円からある。 |
| 0.9768 | n4-tara | particle | accept | もし百万円もらったら、何がしますか。 |
| 0.9761 | n1-tomo-arou | particle | accept | 銀行ともあろうものが、お客様のお金がなくすとは。 |
| 0.9759 | n3-to-iu-noun | ungrammatical | accept | 外国で暮らしたいのという気持ちが強いです。 |
| 0.9755 | n3-you-to-suru | particle | accept | 弟は先生の話に全然聞こうとしません。 |
| 0.9753 | n2-sue-ni | particle | accept | 話し合いを重ねた末、家族は赤ちゃんの名前が決めた。 |
| 0.9750 | n1-majiki | ungrammatical | accept | 患者の秘密を話すのは、医者にあるまじきだ。 |
| 0.9747 | n1-te-yamanai | particle | accept | チームの勝利が心から願ってやまない。 |
| 0.9742 | n4-te-oku | particle | accept | 窓に少し開けておいてください。 |
| 0.9735 | n3-tokoro-datta | particle | accept | 携帯が川に落とすところだった。 |
| 0.9734 | n2-ta-tokoro-de | ungrammatical | accept | いくら文句を言いたところで、何も変わらない。 |
| 0.9719 | n1-no-itari | particle | accept | 若気の至りで、髪が緑に染めてしまった。 |
| 0.9718 | n2-ue-de | lookalike | accept | 外国語を学ぶ上に、大切なことは何ですか。 |
| 0.9718 | n1-ni-shite | particle | accept | 家を一瞬にして燃え落ちた。 |
| 0.9709 | n4-volitional | connection | accept | ベンチで休まよう。 |
| 0.9701 | n2-ni-kimatte-iru | register | accept | 寝ないと、明日は疲れるに決まってるですよ。 |
| 0.9698 | n5-ga-subject | ungrammatical | accept | 私がはらいいます。 |
| 0.9695 | n1-ga-saigo | meaning | accept | こたつに入ったら最後、出られる。 |
| 0.9688 | n5-goro-gurai | lookalike | accept | 家から駅まで二十分ごろかかります。 |
| 0.9684 | n3-tame-reason | particle | accept | 強風のため、イベントを中止になりました。 |
| 0.9683 | n2-ni-oujite | meaning | accept | 先生は生徒の名前に応じた宿題を出す。 |
| 0.9682 | n1-taru-mono | particle | accept | 主将たるもの、決して仲間が見捨ててはならない。 |
| 0.9678 | n1-bekarazu | particle | accept | 校内の廊下に走るべからず。 |
| 0.9676 | n1-kara-aru | particle | accept | 漁師は三十キロからある魚が釣り上げた。 |
| 0.9675 | n2-wo-kikkake-ni | ungrammatical | accept | 医者の忠告をきっかけに、走り始まった。 |
| 0.9664 | n3-yagaru | particle | accept | 人のケーキが勝手に食べやがって！ |
| 0.9661 | n4-cha-dame | connection | accept | 人の日記を読んでじゃいけないよ。 |
| 0.9656 | n3-no-kawari-ni | connection | accept | 今朝はコーヒー代わりにお茶を飲みました。 |
| 0.9640 | n5-masu | lookalike | accept | 今夜は十一時で寝ます。 |
| 0.9638 | n2-ni-hanshite | connection | accept | 親の願いに反する、彼はミュージシャンになった。 |
| 0.9625 | n2-tsuide-ni | connection | accept | スーパーに行くのついでに、卵も買ってきてくれない？ |
| 0.9608 | n3-to-shitara | particle | accept | 一週間休みがあるとしたら、何がする？ |
| 0.9606 | n2-koto-dakara | connection | accept | 忘れっぽいの父のことだから、また眼鏡をなくすだろう。 |
| 0.9604 | n1-ga-saigo | particle | accept | この電車が逃したが最後、朝まで次はない。 |
| 0.9599 | n2-mono-dakara | meaning | accept | ケーキがおいしかったもんだから、全部食べてね。 |
| 0.9599 | n1-gatera | particle | accept | 朝、犬の散歩にがてら新聞を買ってきた。 |
| 0.9596 | n1-kiri | particle | accept | 週末は恋人を二人きりで過ごしたい。 |
| 0.9589 | n3-ni-yotte | ungrammatical | accept | この絵はゴッホによって描きました。 |
| 0.9560 | n5-ichiban | particle | accept | 果物では何は一番好きですか。 |
| 0.9558 | n4-sa | particle | accept | 夏の暑さをまだ慣れません。 |
| 0.9556 | n1-meku | particle | accept | 見知らぬ人は、謎めいた笑顔にしていた。 |
| 0.9553 | n5-yo | connection | accept | あの店は安いだよ。 |
| 0.9548 | n2-kanenai | particle | accept | 田中さんなら、会議に忘れかねない。 |
| 0.9548 | n3-wake | particle | accept | どうりでフランス語を上手なわけですね。 |
| 0.9544 | n4-ba | ungrammatical | accept | 何をすれればいいですか。 |
| 0.9532 | n1-zu-ni-wa-sumanai | connection | accept | 本をなくしたから、新しいのを買うでは済まない。 |
| 0.9529 | n5-mo | connection | accept | 明日もはお休みです。 |
| 0.9522 | n4-potential | connection | accept | 私は少し泳げれます。 |
| 0.9506 | n1-sobakara | meaning | accept | 人の名前は、聞いたそばから覚えてしまう。 |
| 0.9499 | n2-koto-wa-nai | register | accept | 謝ることはありませんだよ。 |
| 0.9492 | n1-de-wa-arumaishi | meaning | accept | 大人じゃあるまいし、料理くらい自分でできるよ。 |
| 0.9491 | n2-you-ga-nai | particle | accept | 景色を美しくて、言い表しようがなかった。 |
| 0.9489 | n4-te-miru | ungrammatical | accept | ちょっと着ってみてもいいですか。 |
| 0.9484 | n2-ni-motozuite | particle | accept | 先生は教科書に基づいてテストが作った。 |
| 0.9479 | n2-koto-dakara | meaning | accept | いつも時間を守る駅のことだから、もう着いているだろう。 |
| 0.9477 | n2-koto-kara | particle | accept | 猫の形をしていることから、この島を猫島と呼ばれる。 |
| 0.9457 | n2-kara-suru-to | ungrammatical | accept | ポスターからして、その映画は怖くそうだ。 |
| 0.9457 | n2-ni-mo-kakawarazu | meaning | accept | 注意されたにもかかわらず、友達は嵐の中に出かけなかった。 |
| 0.9446 | n2-to-iu-yori | ungrammatical | accept | 怒っているというより、がっかりしてある。 |
| 0.9443 | n2-ni-watatte | particle | accept | 祖父は四十年にわたって同じ会社に働いた。 |
| 0.9435 | n4-zutsu | ungrammatical | accept | 毎日、少ずつよくなっています。 |
| 0.9422 | n4-honorific-o-ni-naru | connection | accept | 社長はこの資料をご読みになりましたか。 |
| 0.9414 | n2-de-arou | particle | accept | 新しい駅ができると、町を訪れる人に多くなるであろう。 |
| 0.9406 | n2-te-naranai | particle | accept | 試験の結果を心配でならない。 |
| 0.9397 | n5-to-with | ungrammatical | accept | 家族とで旅行します。 |
| 0.9381 | n3-wake-de-wa-nai | particle | accept | 全員が宿題が嫌うわけではない。 |
| 0.9377 | n2-zaru-wo-enai | particle | accept | 高すぎて、旅行にあきらめざるを得なかった。 |
| 0.9372 | n3-wake-de-wa-nai | ungrammatical | accept | 怒っているわけじゃなくで、疲れただけです。 |
| 0.9361 | n5-ni-time | meaning | accept | 授業は八時間半に始まります。 |
| 0.9351 | n2-ni-hoka-naranai | connection | accept | 彼の沈黙は、罪悪感の表れるにほかならない。 |
| 0.9335 | n1-wo-yoso-ni | particle | accept | 彼女はファンの期待をよそに、グループが辞めた。 |
| 0.9326 | n1-to-wa | particle | accept | 物静かな同級生を有名な歌手になるとは。 |
| 0.9322 | n5-question-ga | meaning | accept | かばんの中に何がいますか。 |
| 0.9318 | n1-mono-wo | connection | accept | 一言聞けば貸したのものを。 |
| 0.9318 | n1-te-yamanai | connection | accept | あなたのご成功を祈るてやみません。 |
| 0.9314 | n1-ni-shite | lookalike | accept | 彼女は八十歳にしては初めて文学賞を受賞した。 |
| 0.9303 | n5-nakute-mo-ii | lookalike | accept | 部屋でスリッパをはかなくてもいけませんか。 |
| 0.9298 | n5-question-word-mo | ungrammatical | accept | 店にだれもがいません。 |
| 0.9294 | n2-ta-tokoro-de | meaning | accept | 今電話したところで、彼は出るよ。 |
| 0.9283 | n2-ni-hoka-naranai | ungrammatical | accept | この勝利は、チームの努力の結果にほかなりない。 |
| 0.9219 | n4-hodo-nai | meaning | accept | 今日は先週ほど暑いです。 |
| 0.9209 | n1-wo-motte | particle | accept | 当選者はメールをもってお知らせします。 |
| 0.9195 | n1-n-ga-tame | connection | accept | 理論を証明しんがため、彼女はすべてを賭けた。 |
| 0.9189 | n2-koto-kara | particle | accept | 彼の靴をぬれていることから、雨の中を歩いたと思われる。 |
| 0.9188 | n4-te-aru | connection | accept | 机の上に鍵が落ちてあります。 |
| 0.9173 | n3-hazu-ga-nai | particle | accept | 彼は慎重だから、会議が忘れるはずがない。 |
| 0.9166 | n5-no-one | particle | accept | このかさを私のです。 |
| 0.9145 | n4-to-ii | connection | accept | 明日はいい天気になったといいね。 |
| 0.9138 | n1-nari-ni | particle | accept | 十代の若者にも、彼らなりの悩みにある。 |
| 0.9138 | n1-ni-koshita-koto-wa-nai | particle | accept | 災害を備えて、電池は持っておくに越したことはない。 |
| 0.9128 | n5-ga-but | connection | accept | あのう、すみませんですが、駅はどちらですか。 |
| 0.9109 | n2-mono-dakara | connection | accept | 電車が止まったのものですから、遅れてしまいました。 |
| 0.9105 | n2-koto-ka | ungrammatical | accept | 今年、どれほど家が恋しいかったことか。 |
| 0.9102 | n3-rareru-honorific | ungrammatical | accept | 東京にはいつ着きられましたか。 |
| 0.9087 | n3-wake-ni-wa-ikanai | particle | accept | 部長の誘いが断るわけにはいかない。 |
| 0.9038 | n2-mono-ga-aru | particle | accept | 弟の覚えの速さを、驚くものがある。 |
| 0.9038 | n1-mamire | particle | accept | 犬が泥まみれでなっていた。 |
| 0.9019 | n2-wo-hajime | particle | accept | ラーメンをはじめ、和食を外国でも人気だ。 |
| 0.9016 | n2-mono-no | meaning | accept | 何年も日本語を勉強したものの、話すときはまだ緊張しない。 |
| 0.9009 | n1-ni-kakotsukete | connection | accept | 彼はハワイ出張するにかこつけて、休暇を楽しんだ。 |
| 0.9007 | n5-yo | ungrammatical | accept | 駅はあちらでよ。 |
| 0.9004 | n4-te-yokatta | meaning | accept | 昨日は、手を貸してありがとう。 |
| 0.9003 | n3-te-shou-ga-nai | ungrammatical | accept | 明日が不安でたまりない。 |
| 0.8997 | n3-tabi-ni | particle | accept | この料理を食べるたびに、祖母が思い出す。 |
| 0.8984 | n5-koko-soko-asoko | particle | accept | ここに郵便局です。 |
| 0.8979 | n2-mono-ga-aru | meaning | accept | 故郷を離れるのは、安いものがある。 |
| 0.8978 | n4-sa-particle | register | accept | あんなの、すぐできますさ。 |
| 0.8960 | n3-to-iu-ka | ungrammatical | accept | 面白くないというか、わかりにくいの映画でした。 |
| 0.8956 | n3-tte-ba | particle | accept | お母さんったら、また携帯が忘れたの。 |
| 0.8953 | n1-de-wa-arumaishi | meaning | accept | 人間じゃあるまいし、休憩くらい取らせてよ。 |
| 0.8928 | n5-goro-gurai | particle | accept | 一日に三時間ぐらいを勉強します。 |
| 0.8909 | n3-wake | connection | accept | マラソンを走ったなら、疲れているなわけですね。 |
| 0.8898 | n4-volitional | connection | accept | 駅まで一緒に行きよう。 |
| 0.8894 | n1-n-ga-tame | particle | accept | 家族に養わんがため、彼は三つの仕事を掛け持ちした。 |
| 0.8879 | n5-question-word-ka | lookalike | accept | 日曜日は何かに行きましたか。 |
| 0.8799 | n4-temo | particle | accept | 何が飲んでも、私は太りません。 |
| 0.8776 | n4-koto-ni-suru | particle | accept | 毎晩、十一時で寝ることにしています。 |
| 0.8774 | n3-koso | ungrammatical | accept | こそこちら、助かりました。 |
| 0.8771 | n2-mono-nara | particle | accept | できるものなら、仕事に辞めて世界を旅したい。 |
| 0.8751 | n1-nari | meaning | accept | 友達は私の髪型を見るなり、笑い出そう。 |
| 0.8728 | n2-wo-kikkake-ni | connection | accept | 友達のアドバイスをきっかけで、日本語を勉強し始めた。 |
| 0.8670 | n1-majiki | particle | accept | あの議員は、議員にあるまじき嘘がついた。 |
| 0.8655 | n3-beki | particle | accept | 電車の中が大きな声で話すべきではない。 |
| 0.8618 | n4-ageru | lookalike | accept | 佐藤さんは私に花をあげました。 |
| 0.8601 | n2-ni-shiro | particle | accept | 理由が何にせよ、二度も遅刻するのを問題だ。 |
| 0.8600 | n5-te-form-su | particle | accept | 借りた本に返して、帰りました。 |
| 0.8538 | n4-tame-ni | particle | accept | 医者なるために、勉強しています。 |
| 0.8536 | n1-dani | connection | accept | 仕事を失うなど、想像しただに恐ろしい。 |
| 0.8460 | n1-kara-aru | lookalike | accept | お祭りには五万人からある人が来た。 |
| 0.8431 | n4-question-word-demo | particle | accept | 暇なときは、いつでもに電話してね。 |
| 0.8354 | n2-kaneru | ungrammatical | accept | 割引はいたしかねますです。 |
| 0.8267 | n2-ge | ungrammatical | accept | 新しい生徒は、初日、不安げあった。 |
| 0.8159 | n1-ni-soku-shite | particle | accept | 学校は時代に即して校則が変えた。 |
| 0.8149 | n2-kara-koso | particle | accept | 一度を失敗したからこそ、今はやり方がわかる。 |
| 0.8145 | n5-kara-because | connection | accept | 疲れているですから、少し休みます。 |
| 0.8128 | n4-sa-particle | connection | accept | 大丈夫ださ、きっと受かるさ。 |
| 0.8100 | n3-kiru | particle | accept | 今月のデータが使い切った。 |
| 0.8084 | n1-wo-mono-tomo-sezu | particle | accept | 若い女性は周囲の疑いをものともせず、会社が始めた。 |
| 0.7955 | n1-n-bakari | connection | accept | 子どもは今にも泣きんばかりの顔をしていた。 |
| 0.7886 | n2-ageku | connection | accept | 友達と何時間も言い合うあげく、結論は出なかった。 |
| 0.7883 | n5-de-total | lookalike | accept | 二つにいくらですか。 |
| 0.7859 | n1-katagata | particle | accept | ご報告かたがた、お礼が申し上げます。 |
| 0.7844 | n5-e-ni-destination | lookalike | accept | 五時に家で帰ります。 |
| 0.7831 | n2-koto-ni | particle | accept | 驚いたことに、弟を自分の部屋を掃除した。 |
| 0.7817 | n2-koto-naku | particle | accept | 彼女はあきらめることなく、練習が続けた。 |
| 0.7584 | n4-darou | particle | accept | その噂を本当だろうか。 |
| 0.7583 | n4-passive | particle | accept | 私は先生が名前を呼ばれました。 |
| 0.7512 | n3-tsutsu-aru | particle | accept | 古い習慣を消えつつある。 |
| 0.7442 | n3-gachi | particle | accept | 忙しいと、物に忘れがちだ。 |
| 0.7417 | n1-meku | connection | accept | このごろ、だいぶ秋めくてきましたね。 |
| 0.7365 | n2-mai | ungrammatical | accept | 彼は考えを変わるまい。 |
| 0.7326 | n4-tokoro | meaning | accept | たった今、空港に着くところです。 |
| 0.7304 | n4-uchi-ni | connection | accept | 暗くなるうちに帰ろう。 |
| 0.7111 | n2-ni-sai-shite | particle | accept | チェックインに際し、館内の規則がお読みください。 |
| 0.7062 | n2-osore-ga-aru | particle | accept | ドアを鍵をかけないと、泥棒に入られるおそれがあります。 |
| 0.7045 | n3-hodo | connection | accept | 怖くて眠れないほどな映画でした。 |
| 0.6986 | n2-wo-megutte | particle | accept | 兄弟を父の家をめぐって争っている。 |
| 0.6907 | n2-hanmen | particle | accept | 姉をスポーツが好きな一方、私は読書のほうが好きだ。 |
| 0.6841 | n4-passive | ungrammatical | accept | 電車で隣の人に足を踏まられました。 |
| 0.6609 | n3-darake | particle | accept | お祭りのあと、道をごみだらけだ。 |
| 0.6510 | n4-toku | connection | accept | 映画の券は昨日、買ってといたよ。 |
| 0.6481 | n3-hodo | ungrammatical | accept | 驚くほど簡単のテストでした。 |
| 0.6328 | n3-kakeru | particle | accept | 授業中を眠りかけた。 |
| 0.6316 | n3-nante | particle | accept | 月曜日がなんて、大嫌い。 |
| 0.6302 | n4-wa-kashira | particle | accept | このドレス、私を似合うかしら。 |
| 0.6254 | n3-saichuu | particle | accept | シャワーが浴びている最中に、ノックされた。 |
| 0.6214 | n3-yagaru | register | accept | 出たとたんに降りやがってですね！ |
| 0.6113 | n4-bakari | connection | accept | 買ったばかりな時計を落としました。 |
| 0.5996 | n4-to-conditional | particle | accept | この道をまっすぐ行くと、駅にあります。 |
| 0.5987 | n5-i-adjectives | connection | accept | 今日の天気は悪いじゃないです。 |
| 0.5858 | n2-to-iu-yori | connection | accept | 今日は寒いだというより、凍えそうだ。 |
| 0.5857 | n4-nasai | particle | accept | 食べる前に、手に洗いなさい。 |
| 0.5738 | n3-ppanashi | particle | accept | ドアが開けっぱなしにしないで。 |
| 0.5699 | n4-transitive-intransitive | particle | accept | 私のクラスを十時に始まります。 |
| 0.5683 | n3-zu | particle | accept | 一晩中、寝ずで勉強した。 |
| 0.5582 | n4-nakute | particle | accept | 彼女を来なくて、さびしかったです。 |
| 0.5582 | n4-shi | connection | accept | 彼は親切し、頭もいいです。 |
| 0.5541 | n3-te-kara-de-nai-to | particle | accept | 予定が確認してからでないと、答えられない。 |
| 0.5445 | n3-nakucha | particle | accept | 今夜はレポートが終わらせなきゃ。 |
| 0.5301 | n4-yotei | meaning | accept | 授業は九時に始まった予定です。 |
| 0.5243 | n5-ni-iku | meaning | accept | 明日は図書館に本を借りに行きました。 |
| 0.5201 | n5-ja-arimasen | connection | accept | このかさは高いじゃありません。 |
