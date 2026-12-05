# C4 findings to fix before training (2026-12-05)

From the C4 spot check (batches 01-07). Labels (wrong) are right; error types or targets are off.

## Loose matches: a rule or target_form hit a word that isn't the grammar point
連れていく/連れてきた→につれて · 目を通す→を通して · 気にかける→にかけては · 当たる→にあたって · 合っている→とあって · ところ (place)→ところ · こと nominalizer→ことだ · 一方だ (trend)→一方/反面 · をめぐって+ある→てある · 言い訳をした→ないと · を始めた→をはじめ · からの便り/からすると→からある · 応じて→に · ものかもしれない→ものか · ことにしている→にして · 距離を置いて→をおいて · 加えて下さい→に加えて · 掛けに→で一番 · 上 (うえ)→上(じょう) · ものではない→ものだから · のようではない→ようでは · わけではない→わけだ · ことかい→ことか · 別として→として · 家族の方→のほうが · とはいえない→とはいえ · 傘→adjective さ · おろか (foolish)→はおろか · 足りない (verb)→に足りない · さえ alone→さえ〜ば · ことから遠ざかる→ことから · 持っている→をもって · 最たるもの→たるもの · ではない→である · やまなかった→てやまない

## Rules failing more than once
- n2-tsutsu:lookalike:0 makes つつあるある (doubling, not a lookalike)
- n2-wo-hajime:connection:0, n2-you-de-wa:connection:1, n1-ni-taru:connection:1: loose matches above
- n4-honorific-o-ni-naru:lookalike:0/1, n4-special-keigo:lookalike:3: humble-for-honorific labelled register; should be lookalike

## From batches 08-11
Loose matches: インフレについていく→について · ものの言い方→ものの · ながら "while" / 生まれながらに→ながら(も) · にせよ (command of する)→にせよ · 私のみたい→のみ · というものがある→ものがある · 寄ってくる→によって · ため purpose→ため reason · 当てにしても→にしても · であれば→であれ · かのような→のような · ないでくれ→ないで "without" · いい加減にしたら→にしたら · 常日頃から→からすると · 完全に→になる · なくてはいけない→なくて (reason) · で一番→で (means) · 後にして→にして
Rules failing twice: n2-bakari-ka:lookalike:0 (drops か: should be connection) · n2-nagara-although:connection:0 · n2-ni-shiro:connection:0
Keigo: n4-special-keigo:lookalike:0/2 humble いただく labelled register.

## Too strict (target_forms miss valid forms)
- n3-zurai: `づらい` rejects past づらかった (C3 agent, 2026-12-05)
- n1-kirai-ga-aru: rejects polite きらいがあります/ありました (C3 agent)
