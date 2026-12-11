# Learner evaluation `r5-130m`

- Run: `r5-130m` (`130m`, `sbintuitions/modernbert-ja-130m`)
- Rows: 2526 (correct 1263, incorrect 1263); points covered: 421
- Temperature: `2.1460`; global thresholds: accept `0.4481`, reject `0.4481`

## Overall

| metric | value |
|---|---|
| correct accepted | 93.90% |
| wrong caught | 84.72% |
| unsure | 0.00% |

Learner gate (correct accepted >= 0.92): PASS (93.90%)

## By level

| level | n | correct | wrong | correct accepted | wrong caught | unsure |
|---|---|---|---|---|---|---|
| N5 | 576 | 288 | 288 | 96.88% | 92.01% | 0.00% |
| N4 | 588 | 294 | 294 | 94.22% | 84.69% | 0.00% |
| N3 | 498 | 249 | 249 | 95.58% | 83.53% | 0.00% |
| N2 | 474 | 237 | 237 | 89.45% | 84.39% | 0.00% |
| N1 | 390 | 195 | 195 | 92.31% | 75.90% | 0.00% |

## By normalized length (chars without whitespace)

| length | n | correct | wrong | correct accepted | wrong caught | unsure |
|---|---|---|---|---|---|---|
| <=10 | 167 | 99 | 68 | 96.97% | 89.71% | 0.00% |
| 11-15 | 784 | 398 | 386 | 97.99% | 84.46% | 0.00% |
| 16-20 | 1049 | 514 | 535 | 93.58% | 84.86% | 0.00% |
| >=21 | 526 | 252 | 274 | 86.90% | 83.58% | 0.00% |

## Wrong caught by error_type

| error_type | n | wrong caught |
|---|---|---|
| connection | 454 | 88.99% |
| meaning | 90 | 70.00% |
| register | 66 | 84.85% |
| particle | 348 | 84.20% |
| lookalike | 31 | 70.97% |
| ungrammatical | 269 | 85.50% |
| unnatural | 5 | 40.00% |

## False rejects (correct rows not accepted)

| p | point | verdict | text |
|---|---|---|---|
| 0.0088 | n4-special-keigo | reject | お客様、どうぞお茶を召し上がってください。 |
| 0.0105 | n2-eru-uru | reject | 来年、また物価が上がり得る。 |
| 0.0107 | n3-totan | reject | カレーのにおいをかいだとたん、お腹がすいた。 |
| 0.0117 | n2-ni-sai-shite | reject | 入社に際し、初日は身分証明書をお持ちください。 |
| 0.0147 | n1-omoikiya | reject | 財布を落としたと思いきや、かばんの底にあった。 |
| 0.0152 | n1-te-kara-to-iu-mono | reject | 犬を飼ってからというもの、毎日散歩に行っている。 |
| 0.0155 | n4-naide | reject | 電車に乗らないで、歩いて行きました。 |
| 0.0160 | n5-te-kara | reject | 顔を洗ってから、朝ご飯を食べます。 |
| 0.0169 | n3-kurai-degree | reject | おなかが痛くなるくらい笑いました。 |
| 0.0177 | n2-to-ieba | reject | 京都といえば、去年お寺に行ったよ。 |
| 0.0188 | n4-passive | reject | 私は先生に名前を呼ばれました。 |
| 0.0210 | n2-kara-suru-to | reject | 黒い雲からすると、たぶん雨が降る。 |
| 0.0231 | n2-nuki-de | reject | 昼ご飯抜きで、午後ずっと働いた。 |
| 0.0238 | n4-te-choudai | reject | お母さん、りんごを一つちょうだい。 |
| 0.0240 | n4-zutsu | reject | 毎日、新しい漢字を三つずつ覚えています。 |
| 0.0263 | n4-question-word-demo | reject | この町には、コンビニがどこにでもあります。 |
| 0.0287 | n2-koto-ka | reject | 弟に何度、部屋を片付けなさいと言ったことか。 |
| 0.0287 | n1-gatera | reject | 朝、犬の散歩がてら新聞を買ってきた。 |
| 0.0305 | n4-transitive-intransitive | reject | 風が窓を開けました。 |
| 0.0311 | n3-kurai-degree | reject | 何でも食べられるくらいお腹がすいていました。 |
| 0.0407 | n1-ni-itatte | reject | うちはみんなスポーツ好きで、祖母に至っては毎朝走っている。 |
| 0.0410 | n2-tsutsu | reject | 勉強すべきだと知りつつ、動画を見続けた。 |
| 0.0436 | n1-nari | reject | 兄は家に帰るなり、冷蔵庫へ走った。 |
| 0.0456 | n2-to-iu-yori | reject | 先生は先生というより、友達みたいだ。 |
| 0.0502 | n4-aida | reject | 電車に乗っている間、ずっと音楽を聞いていました。 |
| 0.0538 | n4-special-keigo | reject | 先生は明日、何時ごろいらっしゃいますか。 |
| 0.0578 | n5-adverbs-ku-ni | reject | 図書館では静かに話してください。 |
| 0.0583 | n2-nagara-although | reject | 友達は答えを知っていながら、教えてくれなかった。 |
| 0.0583 | n1-meku | reject | 友達のメッセージは、少し秘密めいた調子だった。 |
| 0.0684 | n4-zutsu | reject | みんな、お菓子を二つずつ取ってください。 |
| 0.0717 | n2-zaru-wo-enai | reject | 上司に頼まれたので、土曜日も働かざるを得ない。 |
| 0.0729 | n1-tomo-arou | reject | 銀行ともあろうものが、お客様のお金をなくすとは。 |
| 0.0735 | n1-wo-yoso-ni | reject | 友人は家族の心配をよそに、一人で山に登った。 |
| 0.0765 | n2-ni-shite-mireba | reject | 観光客にすれば、東京の電車は複雑だ。 |
| 0.0872 | n1-taru-mono | reject | 警察官たるもの、常に市民の安全を考えるべきだ。 |
| 0.0905 | n2-mono-no | reject | ホテルは安かったものの、清潔だった。 |
| 0.0907 | n3-koso | reject | 仕事が好きだからこそ、大変なんです。 |
| 0.0910 | n3-hodo | reject | おなかが痛くなるほど笑いました。 |
| 0.0965 | n2-ageku | reject | 二時間も列に並んだあげく、チケットは完売だった。 |
| 0.1001 | n2-ni-kakete-wa | reject | 歌にかけては、クラスで友達が一番だ。 |
| 0.1081 | n4-shi | reject | 彼は親切だし、頭もいいです。 |
| 0.1105 | n1-tomo-naru-to | reject | 高校三年ともなると、本気で勉強する。 |
| 0.1141 | n1-mamire | reject | 夏の暑い中を走って、服が汗まみれになった。 |
| 0.1145 | n2-ni-kagirazu | reject | 東京に限らず、日本の多くの都市は観光客でいっぱいだ。 |
| 0.1183 | n2-ni-kuwaete | reject | この仕事は給料に加えて、労働時間も短い。 |
| 0.1240 | n5-yori | reject | この町は私の町より大きいです。 |
| 0.1328 | n4-aida | reject | 赤ちゃんが寝ている間に、料理をしました。 |
| 0.1338 | n1-majiki | reject | あの議員は、議員にあるまじき嘘をついた。 |
| 0.1374 | n4-bakari | reject | 昼ご飯を食べたばかりで、まだお腹がいっぱいです。 |
| 0.1445 | n3-kuse-ni | reject | 兄は全然掃除しないくせに、部屋が汚いと文句を言う。 |
| 0.1519 | n1-ni-hikikae | reject | 前の試合にひきかえ、今日のチームは本当によくやった。 |
| 0.1535 | n1-nara-iza-shirazu | reject | 週末ならいざしらず、平日の夜にこの騒音は困る。 |
| 0.1629 | n5-ga-but | reject | あのう、すみませんが、駅はどちらですか。 |
| 0.1717 | n4-kedo | reject | あの、すみませんけど、ちょっとお願いがあります。 |
| 0.1729 | n3-tte-ba | reject | ねえ、聞いてってば。 |
| 0.1833 | n1-to-iedomo | reject | 社長といえども、会社のルールには従うべきだ。 |
| 0.1913 | n2-wo-tsuujite | reject | アプリを通じて、恋人と知り合いました。 |
| 0.2300 | n2-ni-kuwaete | reject | 子どもはもちろん、大人もこの公園が好きだ。 |
| 0.2379 | n2-koto-kara | reject | 猫の形をしていることから、この島は猫島と呼ばれる。 |
| 0.2450 | n2-you-de-wa | reject | 少し歩いて疲れるようでは、富士山には登れない。 |
| 0.2453 | n2-dokoro-ka | reject | やせるどころか、三キロも太った。 |
| 0.2632 | n2-ni-mo-kakawarazu | reject | 休みだったにもかかわらず、父は仕事に行った。 |
| 0.2670 | n5-name-suffixes | reject | 田中様、こちらへどうぞ。 |
| 0.2798 | n2-ni-sakidatte | reject | ツアーを始めるに先立って、ガイドが日程を説明します。 |
| 0.2870 | n2-ni-mo-kakawarazu | reject | 注意されたにもかかわらず、友達は嵐の中に出かけた。 |
| 0.2872 | n5-kara-made | reject | 昨日は十時まで勉強しました。 |
| 0.2945 | n4-kamo-shirenai | reject | 熱があるので、風邪かもしれません。 |
| 0.3258 | n5-te-form-irregular | reject | 宿題をして、すぐテレビを見ました。 |
| 0.3317 | n2-wo-hajime | reject | ラーメンをはじめ、和食は外国でも人気だ。 |
| 0.3386 | n5-te-form | reject | 朝ご飯を食べて、学校へ行きました。 |
| 0.3486 | n3-ni-shite-wa | reject | 七歳の子にしては、絵が上手だ。 |
| 0.3835 | n4-teru | reject | ねえ、今何やってる？ |
| 0.3903 | n3-no-kawari-ni | reject | 日本語を教える代わりに、友だちに英語を教えてもらっています。 |
| 0.4009 | n3-ni-taishite | reject | 私は早く起きるのに対して、友だちは遅く起きます。 |
| 0.4103 | n3-sae-ba | reject | 枕さえあれば、どこでも寝られます。 |
| 0.4155 | n5-te-form | reject | ニュースを見て、すぐ寝ました。 |
| 0.4444 | n4-chau | reject | ひとりでケーキを丸ごと食べちゃった。 |

## Missed wrong rows (incorrect rows not rejected)

| p | point | error_type | verdict | text |
|---|---|---|---|---|
| 0.9934 | n5-masen | particle | accept | 日曜日は仕事がしません。 |
| 0.9910 | n5-question-word-ka | lookalike | accept | 日曜日は何かに行きましたか。 |
| 0.9898 | n3-tame-reason | particle | accept | 強風のため、イベントを中止になりました。 |
| 0.9893 | n5-ta-hou-ga-ii | connection | accept | あまり頑張らなかったほうがいいです。 |
| 0.9890 | n5-nakereba | lookalike | accept | 今夜は洗濯をしなくてなりません。 |
| 0.9887 | n5-name-suffixes | unnatural | accept | 山本さんは銀行員さんです。 |
| 0.9883 | n3-ni-yotte | ungrammatical | accept | この絵はゴッホによって描きました。 |
| 0.9875 | n3-shika-nai | particle | accept | 雨がやむまでを待つしかない。 |
| 0.9857 | n5-tsumori | meaning | accept | 夏休みに北海道へ行ったつもりです。 |
| 0.9843 | n1-wo-motte | particle | accept | 当選者はメールをもってお知らせします。 |
| 0.9842 | n3-temo-kamawanai | particle | accept | カードを払っても構いませんか。 |
| 0.9827 | n4-node | particle | accept | 頭痛をするので、早く帰ってもいいですか。 |
| 0.9825 | n4-you-ni-purpose | connection | accept | いい点が取れましたように。 |
| 0.9814 | n3-ni-yoru-to | unnatural | accept | 天気予報によると、週末は晴れです。 |
| 0.9801 | n1-ni-shite | lookalike | accept | 彼女は八十歳にしては初めて文学賞を受賞した。 |
| 0.9791 | n5-deshita | particle | accept | 昨日は仕事を休みでした。 |
| 0.9787 | n5-kara-because | connection | accept | 疲れているですから、少し休みます。 |
| 0.9782 | n4-nasai | register | accept | 正しいものを一つ選びなさいます。 |
| 0.9781 | n3-tokoro-datta | ungrammatical | accept | 間違えた電車に乗るところだったです。 |
| 0.9759 | n1-wo-kinjienai | ungrammatical | accept | 会社の嘘には怒りを禁じ得らない。 |
| 0.9759 | n3-totan | ungrammatical | accept | 母が出ていったとたん、子どもが泣き出しだ。 |
| 0.9757 | n3-ppoi | connection | accept | あいつは飽きるっぽいよね。 |
| 0.9756 | n3-ni-kanshite | connection | accept | 田中さんはコンピューターに関するとても詳しいです。 |
| 0.9736 | n4-nai-to-ikenai | particle | accept | 明日までに、レポートが出さなくちゃいけない。 |
| 0.9733 | n4-te-kureru | particle | accept | 友達に駅まで乗せてくれました。 |
| 0.9718 | n4-ba | ungrammatical | accept | 何をすれればいいですか。 |
| 0.9714 | n4-na-naa | ungrammatical | accept | 今日は暑くなあ。 |
| 0.9707 | n2-kaneru | ungrammatical | accept | 割引はいたしかねますです。 |
| 0.9695 | n4-causative | ungrammatical | accept | 子どもを公園で遊ばさせます。 |
| 0.9689 | n5-naru | unnatural | accept | やっと春になれました。 |
| 0.9688 | n3-you-to-suru | ungrammatical | accept | 瓶を開けようとしたですが、開きませんでした。 |
| 0.9685 | n4-mieru-kikoeru | connection | accept | 後ろの席だと、声が聞こえられません。 |
| 0.9682 | n5-ka-or | particle | accept | お茶かジュースか飲みます。 |
| 0.9675 | n5-mo | connection | accept | 明日もはお休みです。 |
| 0.9645 | n3-ni-shite-wa | meaning | accept | 金曜の夜にしては、この店は騒がしい。 |
| 0.9641 | n4-volitional | connection | accept | 駅まで一緒に行きよう。 |
| 0.9638 | n3-muki-muke | connection | accept | これは若い女性向けな雑誌です。 |
| 0.9624 | n4-sa-particle | register | accept | あんなの、すぐできますさ。 |
| 0.9621 | n2-ni-kimatte-iru | register | accept | 寝ないと、明日は疲れるに決まってるですよ。 |
| 0.9599 | n1-ni-taru | connection | accept | このレポートには信頼しに足るデータがある。 |
| 0.9597 | n4-honorific-o-ni-naru | connection | accept | 社長はこの資料をご読みになりましたか。 |
| 0.9582 | n1-bekarazu | register | accept | 寺院内で写真を撮るべからずです。 |
| 0.9566 | n4-tara | particle | accept | もし百万円もらったら、何がしますか。 |
| 0.9561 | n3-muki-muke | particle | accept | この山は初心者に向きだ。 |
| 0.9553 | n4-kosoado-konna | lookalike | accept | あんなに先生になりたいです。 |
| 0.9553 | n2-nuki-de | particle | accept | たまねぎを抜きでお願いします。 |
| 0.9539 | n5-ga-arimasu-imasu | particle | accept | 公園で犬がいます。 |
| 0.9530 | n2-dokoro-ka | connection | accept | 兄は謝りどころか、笑い出した。 |
| 0.9529 | n3-de-aru | register | accept | 私の国の首都はオタワであるよ。 |
| 0.9520 | n5-da | register | accept | 昨日の夜は雨だったです。 |
| 0.9514 | n1-wo-yogi-naku | ungrammatical | accept | けがのため、選手は引退を余儀なくした。 |
| 0.9514 | n3-zu | particle | accept | 一晩中、寝ずで勉強した。 |
| 0.9512 | n1-to-mo-naku | ungrammatical | accept | 誰からともなく歌い出しだ。 |
| 0.9509 | n3-hodo | ungrammatical | accept | 驚くほど簡単のテストでした。 |
| 0.9498 | n1-majiki | ungrammatical | accept | 患者の秘密を話すのは、医者にあるまじきだ。 |
| 0.9491 | n3-ippou-da | meaning | accept | この町の子どもは食べる一方だ。 |
| 0.9480 | n3-to-iu-noun | ungrammatical | accept | 外国で暮らしたいのという気持ちが強いです。 |
| 0.9461 | n1-to-iedomo | particle | accept | 休日とはいえ、仕事がしなければならない。 |
| 0.9461 | n4-tokoro | meaning | accept | たった今、空港に着くところです。 |
| 0.9454 | n1-de-wa-arumaishi | meaning | accept | 人間じゃあるまいし、休憩くらい取らせてよ。 |
| 0.9442 | n2-makuru | particle | accept | 祭りが踊りまくった。 |
| 0.9431 | n4-to-conditional | particle | accept | この道をまっすぐ行くと、駅にあります。 |
| 0.9406 | n4-cha-dame | connection | accept | 川で泳いちゃだめだよ。 |
| 0.9406 | n2-ka-no-you-ni | meaning | accept | 彼は専門家であるかのように話したが、そうだった。 |
| 0.9402 | n1-to-kitara | connection | accept | この路線だときたら、いつも遅れる。 |
| 0.9382 | n5-ka-or | lookalike | accept | 土曜日か日曜日へ行きます。 |
| 0.9328 | n3-rareru-honorific | ungrammatical | accept | 東京にはいつ着きられましたか。 |
| 0.9322 | n2-wo-komete | ungrammatical | accept | 卒業式で、生徒たちは心を込めて歌いた。 |
| 0.9320 | n4-kata | connection | accept | 駅へ行き方を教えてください。 |
| 0.9312 | n1-ni-shite | particle | accept | 家を一瞬にして燃え落ちた。 |
| 0.9311 | n4-passive | ungrammatical | accept | 電車で隣の人に足を踏まられました。 |
| 0.9305 | n3-te-kara-de-nai-to | connection | accept | 先にシャワーを浴びたからでないと、プールに入れない。 |
| 0.9297 | n4-passive | particle | accept | 帰り道で雨が降られました。 |
| 0.9264 | n1-bekarazu | particle | accept | 校内の廊下に走るべからず。 |
| 0.9263 | n1-n-bakari | particle | accept | 彼女は飛び上がらんばかりを喜んだ。 |
| 0.9256 | n1-sobakara | meaning | accept | 人の名前は、聞いたそばから覚えてしまう。 |
| 0.9239 | n1-ni-shite | meaning | accept | この料理は、一流の料理人にして初めて作れないものだ。 |
| 0.9215 | n1-wo-kawakiri-ni | particle | accept | ツアーは、ロンドンを皮切りに各都市に回る。 |
| 0.9205 | n1-sura | connection | accept | 隣の町すらに行ったことがない。 |
| 0.9203 | n4-tagaru | meaning | accept | 私はサッカーをしたがっています。 |
| 0.9191 | n1-sobakara | particle | accept | 庭は、掃くそばから落ち葉にいっぱいになる。 |
| 0.9156 | n3-tabi-ni | particle | accept | この料理を食べるたびに、祖母が思い出す。 |
| 0.9153 | n4-te-morau | ungrammatical | accept | すみません、シャッターを押してもらえますんか。 |
| 0.9116 | n4-temo | particle | accept | 何が飲んでも、私は太りません。 |
| 0.9101 | n4-humble-o-suru | connection | accept | お荷物、ご運びしましょうか。 |
| 0.9096 | n1-ni-soku-shite | ungrammatical | accept | 教師は生徒のレベルに即して教えるべくだ。 |
| 0.9080 | n5-question-word-mo | ungrammatical | accept | 店にだれもがいません。 |
| 0.9043 | n5-adverbs-ku-ni | ungrammatical | accept | 明日は、いつもより早かく起きます。 |
| 0.9029 | n2-ni-kimatte-iru | particle | accept | タクシーを歩くより速いに決まってる。 |
| 0.9028 | n1-wo-kinjienai | connection | accept | 友人の祝辞を聞いて、泣くを禁じ得なかった。 |
| 0.8981 | n4-naide | particle | accept | 電車を乗らないで、歩いて行きました。 |
| 0.8963 | n2-wo-megutte | connection | accept | 新しい税金をめぐる、激しい議論が続いている。 |
| 0.8948 | n4-to-conditional | particle | accept | ビールを飲むと、すぐ顔を赤くなります。 |
| 0.8944 | n2-koto-wa-nai | register | accept | 謝ることはありませんだよ。 |
| 0.8941 | n5-te-wa-ikemasen | particle | accept | 授業中、ゲームにしてはいけません。 |
| 0.8898 | n1-de-wa-arumaishi | meaning | accept | 大人じゃあるまいし、料理くらい自分でできるよ。 |
| 0.8890 | n5-noun-modifying | particle | accept | 姉は作ったケーキはおいしいです。 |
| 0.8817 | n3-ni-taishite | ungrammatical | accept | 店員はお客様に対して丁寧な話すべきです。 |
| 0.8812 | n2-de-arou | particle | accept | 新しい駅ができると、町を訪れる人に多くなるであろう。 |
| 0.8797 | n4-you-ni-purpose | connection | accept | 忘れませんように、書いておきます。 |
| 0.8790 | n2-wo-megutte | ungrammatical | accept | いくつかの都市が五輪の開催をめぐって競いた。 |
| 0.8736 | n5-yo | ungrammatical | accept | 駅はあちらでよ。 |
| 0.8734 | n2-ue-de | meaning | accept | この部屋は狭い上に、家賃は安い。 |
| 0.8733 | n4-te-shimau | connection | accept | 傘をバスの中に忘れでしまいました。 |
| 0.8725 | n1-bekarazu | connection | accept | 電気は現代生活に欠くべからずものだ。 |
| 0.8681 | n1-mono-wo | connection | accept | 一言聞けば貸したのものを。 |
| 0.8511 | n3-wake-de-wa-nai | ungrammatical | accept | 怒っているわけじゃなくで、疲れただけです。 |
| 0.8380 | n3-no-kawari-ni | connection | accept | 今朝はコーヒー代わりにお茶を飲みました。 |
| 0.8354 | n4-zo-ze | register | accept | 今夜、ビールを飲みましょうぜ。 |
| 0.8291 | n2-hanmen | connection | accept | 都会の生活は便利の反面、うるさい。 |
| 0.8264 | n4-you-da | ungrammatical | accept | 夢のように時間でした。 |
| 0.8071 | n3-wari-ni | meaning | accept | このスマホは大きいわりに、重い。 |
| 0.8066 | n2-kara-to-itte | connection | accept | 静かなからといって、冷たい人とは限らない。 |
| 0.8022 | n2-ta-tokoro-de | ungrammatical | accept | いくら文句を言いたところで、何も変わらない。 |
| 0.8001 | n2-jou | ungrammatical | accept | 立場上、コメントでません。 |
| 0.7952 | n1-nara-dewa | meaning | accept | 小さな宿ならではの冷たいサービスがすばらしい。 |
| 0.7902 | n2-nu | ungrammatical | accept | 旅先で、思いがけぬ出来事に出会いぬ。 |
| 0.7890 | n2-mono-ga-aru | particle | accept | この古い歌には、心が打つものがある。 |
| 0.7864 | n4-chau | connection | accept | ひとりでケーキを丸ごと食べてちゃった。 |
| 0.7802 | n2-mono-no | meaning | accept | 何年も日本語を勉強したものの、話すときはまだ緊張しない。 |
| 0.7770 | n4-toku | particle | accept | 飲み物を冷蔵庫を入れとくね。 |
| 0.7752 | n4-gozaimasu | connection | accept | 恐れ入りますが、本日は満席にございます。 |
| 0.7701 | n2-ni-sakidatte | register | accept | 出発に先立ち、切符をご確認してください。 |
| 0.7676 | n4-te-yokatta | meaning | accept | 昨日は、手を貸してありがとう。 |
| 0.7622 | n2-wo-kikkake-ni | particle | accept | 京都への旅行がきっかけに、日本の歴史に興味を持った。 |
| 0.7593 | n4-bakari | connection | accept | 買ったばかりな時計を落としました。 |
| 0.7536 | n2-ni-hanshite | connection | accept | 親の願いに反する、彼はミュージシャンになった。 |
| 0.7496 | n4-te-aru | connection | accept | 机の上に鍵が落ちてあります。 |
| 0.7438 | n3-nante | particle | accept | 月曜日がなんて、大嫌い。 |
| 0.7408 | n3-wake-ni-wa-ikanai | particle | accept | 部長の誘いが断るわけにはいかない。 |
| 0.7377 | n4-mitai | particle | accept | これ、夢にみたい。 |
| 0.7372 | n3-te-shou-ga-nai | ungrammatical | accept | 明日が不安でたまりない。 |
| 0.7352 | n3-jan | register | accept | このゲーム、思ったより簡単ですじゃん。 |
| 0.7271 | n3-to-iu-koto | connection | accept | 電車は少し遅れるのということです。 |
| 0.7270 | n1-mamire | particle | accept | 犬が泥まみれでなっていた。 |
| 0.7261 | n3-ni-shite-mo | particle | accept | バスにしても電車にしても、一時間にかかる。 |
| 0.7212 | n2-osore-ga-aru | particle | accept | ドアを鍵をかけないと、泥棒に入られるおそれがあります。 |
| 0.7210 | n4-embedded-question | connection | accept | トイレはどこにありますか知っていますか。 |
| 0.7124 | n2-nuku | ungrammatical | accept | 最後まで、一緒に頑張り抜かう。 |
| 0.7079 | n3-tokoro-datta | particle | accept | 携帯が川に落とすところだった。 |
| 0.7003 | n2-wo-kikkake-ni | ungrammatical | accept | 医者の忠告をきっかけに、走り始まった。 |
| 0.6725 | n2-kara-suru-to | ungrammatical | accept | ポスターからして、その映画は怖くそうだ。 |
| 0.6625 | n4-koto-ni-suru | particle | accept | 毎晩、十一時で寝ることにしています。 |
| 0.6532 | n1-to-kitara | particle | accept | ルームメイトときたら、皿が全然洗わない。 |
| 0.6511 | n1-kiri | particle | accept | 週末は恋人を二人きりで過ごしたい。 |
| 0.6464 | n4-te-oku | particle | accept | 窓に少し開けておいてください。 |
| 0.6356 | n3-gachi | ungrammatical | accept | 今週は曇りがちだったです。 |
| 0.6343 | n2-ni-kakawarazu | particle | accept | 季節にかかわらず、この店を毎日開いている。 |
| 0.6298 | n3-you-to-suru | connection | accept | 寝るようとしたら、友だちから電話が来ました。 |
| 0.6271 | n2-mono-dakara | meaning | accept | ケーキがおいしかったもんだから、全部食べてね。 |
| 0.6180 | n1-ga-hayai-ka | connection | accept | ドアが開きが早いか、猫が飛び出した。 |
| 0.6167 | n2-wo-chuushin-ni | particle | accept | このゲームは高校生を中心に人気にあります。 |
| 0.6149 | n4-causative-passive | ungrammatical | accept | 忘年会で、ビールをたくさん飲まされられました。 |
| 0.6142 | n1-kiwamarinai | particle | accept | 夜中の電話は迷惑が極まりない。 |
| 0.6107 | n3-bakari | lookalike | accept | テレビばかり見なくて、宿題をしなさい。 |
| 0.6013 | n1-wo-oite | meaning | accept | 彼女をおいて、このプロジェクトを引っ張れる人はいる。 |
| 0.5999 | n4-te-kureru | ungrammatical | accept | 悪いけど、ちょっと手を貸してくれなかい？ |
| 0.5942 | n1-dani | meaning | accept | 警備員は微動だにして立っていた。 |
| 0.5884 | n3-hodo | connection | accept | 怖くて眠れないほどな映画でした。 |
| 0.5840 | n1-kara-aru | lookalike | accept | お祭りには五万人からある人が来た。 |
| 0.5834 | n5-kara-made | lookalike | accept | うちから駅までに歩きます。 |
| 0.5672 | n4-chau | particle | accept | 早くして、電車を行っちゃうよ。 |
| 0.5606 | n2-mono-ka | connection | accept | あの失礼な店には、もう行くのもんか。 |
| 0.5517 | n4-volitional | connection | accept | ベンチで休まよう。 |
| 0.5432 | n3-de-aru | ungrammatical | accept | 彼女は教師でありで、また音楽家でもある。 |
| 0.5369 | n5-question-word-mo | connection | accept | 午後はだれにも電話しました。 |
| 0.5273 | n1-n-bakari | connection | accept | ゴールの瞬間、球場は揺れんばかりな歓声に包まれた。 |
| 0.5266 | n2-ni-mo-kakawarazu | meaning | accept | 注意されたにもかかわらず、友達は嵐の中に出かけなかった。 |
| 0.5251 | n2-you-ga-nai | meaning | accept | 鍵があると、家に入りようがない。 |
| 0.5247 | n3-ba-hodo | lookalike | accept | 使ったら使うほど、使いやすくなります。 |
| 0.5175 | n4-tame-ni | connection | accept | 車を買えるために、貯金しています。 |
| 0.5163 | n5-deshita | connection | accept | テストは簡単じゃないでした。 |
| 0.5060 | n3-tte-ba | particle | accept | お母さんったら、また携帯が忘れたの。 |
| 0.4947 | n5-masenka | particle | accept | 昼ご飯に一緒に食べませんか。 |
| 0.4764 | n3-bakari | connection | accept | 弟はゲームするばかりしています。 |
| 0.4704 | n3-to-iu-ka | particle | accept | っていうか、お腹をすいたね。 |
| 0.4683 | n1-ni-taenai | meaning | accept | 素人の絵だが、鑑賞に堪えない出来だ。 |
| 0.4478 | n1-ga-saigo | connection | accept | 姉は電話で話し出すが最後、何時間も終わらない。 |
| 0.4448 | n2-ni-hoka-naranai | connection | accept | 彼の沈黙は、罪悪感の表れるにほかならない。 |
| 0.4442 | n1-ga-saigo | meaning | accept | こたつに入ったら最後、出られる。 |
| 0.4423 | n2-ni-oujite | meaning | accept | 先生は生徒の名前に応じた宿題を出す。 |
| 0.4238 | n1-sura | meaning | accept | 疲れすぎて、風呂に入ることすらできた。 |
| 0.4205 | n2-ni-tomonatte | connection | accept | 台風に伴う、全便が欠航となります。 |
| 0.3996 | n1-beku | ungrammatical | accept | 警察は行方不明の子どもを見つけるべく、捜索を始まった。 |
| 0.3953 | n1-majiki | particle | accept | あの議員は、議員にあるまじき嘘がついた。 |
| 0.3886 | n2-tsuide-ni | connection | accept | スーパーに行くのついでに、卵も買ってきてくれない？ |
| 0.2863 | n1-zukume | meaning | accept | 泥ずくめの客が、店に入ってきた。 |
| 0.2694 | n1-n-bakari | connection | accept | 子どもは今にも泣きんばかりの顔をしていた。 |
| 0.2622 | n1-to-atte | connection | accept | 人気俳優が出るのとあって、映画館は満員だった。 |
| 0.2484 | n1-ga-hayai-ka | meaning | accept | 先生が出て行くが早いか、生徒たちはおしゃべりを始めたい。 |
| 0.2253 | n1-to-kitara | ungrammatical | accept | うちの犬ときたら、何でもかじるる。 |
| 0.2214 | n1-meku | particle | accept | 見知らぬ人は、謎めいた笑顔にしていた。 |
| 0.2095 | n1-nari | meaning | accept | 友達は私の髪型を見るなり、笑い出そう。 |
