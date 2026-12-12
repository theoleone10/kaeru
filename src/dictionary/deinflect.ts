/*
 * Undo Japanese verb and adjective endings, so a word as it's written in a sentence
 * (食べています, 行かなかった, 高くて) can be found in the dictionary under its plain form.
 *
 * Each rule swaps an ending for another. `from` says what kind of word the text must already be
 * read as for the rule to apply (0: only the text as written); `to` says what the result is.
 * Rules chain: 食べていました → 食べています → 食べている → 食べて → 食べる.
 * A result only counts if the dictionary entry it finds has a matching word class.
 */

export const W = {
  V1: 1, // ichidan verb (食べる)
  V5: 2, // godan verb (飲む)
  VK: 4, // 来る
  VS: 8, // する
  ADJ: 16, // い-adjective
  TE: 32, // a て/で form, before いる, しまう and so on
  TA: 64, // a past た/だ form, before ら and り
  SURU_NOUN: 128, // a noun that takes する (勉強する → 勉強)
} as const;

export interface Rule {
  in: string;
  out: string;
  from: number;
  to: number;
  why: string;
}

export interface Deinflection {
  term: string;
  /** What the dictionary entry must be (0: anything; the text as written). */
  type: number;
  /** Endings undone, outermost first ("polite", "past"). */
  reasons: string[];
}

const { V1, V5, VK, VS, ADJ, TE, TA, SURU_NOUN } = W;
const ANY = 0;

// Godan rows: the plain ending, then its a / i / e / o forms.
const GODAN: [u: string, a: string, i: string, e: string, o: string][] = [
  ['う', 'わ', 'い', 'え', 'お'],
  ['く', 'か', 'き', 'け', 'こ'],
  ['ぐ', 'が', 'ぎ', 'げ', 'ご'],
  ['す', 'さ', 'し', 'せ', 'そ'],
  ['つ', 'た', 'ち', 'て', 'と'],
  ['ぬ', 'な', 'に', 'ね', 'の'],
  ['ぶ', 'ば', 'び', 'べ', 'ぼ'],
  ['む', 'ま', 'み', 'め', 'も'],
  ['る', 'ら', 'り', 'れ', 'ろ'],
];

const rules: Rule[] = [];
const add = (inn: string, out: string, from: number, to: number, why: string) => rules.push({ in: inn, out, from, to, why });

/** One ending on every verb kind: `stem` is what follows the ichidan stem / godan i-stem etc. */
function verbForms(why: string, from: number, endings: { v1: string; v5: (row: (typeof GODAN)[number]) => string; vs: string; vk: string }) {
  add(endings.v1, 'る', from, V1, why);
  for (const row of GODAN) add(endings.v5(row), row[0], from, V5, why);
  add(endings.vs, 'する', from, VS, why);
  add(endings.vk, 'くる', from, VK, why);
  add(endings.vk.replace(/^[こき]/, '来'), '来る', from, VK, why);
}

// Polite ます forms (all on the i-stem).
for (const [suffix, why] of [
  ['ます', 'polite'],
  ['ました', 'polite past'],
  ['ません', 'polite negative'],
  ['ませんでした', 'polite past negative'],
  ['ましょう', 'polite volitional'],
  ['まして', 'polite て-form'],
  ['ましたら', 'polite conditional'],
] as const) {
  verbForms(why, ANY, { v1: suffix, v5: (r) => r[2] + suffix, vs: `し${suffix}`, vk: `き${suffix}` });
}

// Other endings that go on the i-stem.
for (const [suffix, from, why] of [
  ['たい', ADJ, 'want to'],
  ['ながら', ANY, 'while'],
  ['なさい', ANY, 'command'],
  ['そう', ANY, 'looks like'],
  ['すぎる', V1, 'too much'],
  ['やすい', ADJ, 'easy to'],
  ['にくい', ADJ, 'hard to'],
  ['かた', ANY, 'way of'],
] as const) {
  verbForms(why, from, { v1: suffix, v5: (r) => r[2] + suffix, vs: `し${suffix}`, vk: `き${suffix}` });
}

// て / た forms. Godan verbs change sound before them.
const godanTe = (u: string, t: 'て' | 'た'): string[] => {
  const d = t === 'て' ? 'で' : 'だ';
  switch (u) {
    case 'う':
    case 'つ':
    case 'る':
      return [`っ${t}`];
    case 'く':
      return [`い${t}`];
    case 'ぐ':
      return [`い${d}`];
    case 'す':
      return [`し${t}`];
    default:
      return [`ん${d}`]; // ぬ ぶ む
  }
};
for (const [t, type, why] of [
  ['て', TE, 'て-form'],
  ['た', TA, 'past'],
] as const) {
  add(t, 'る', type, V1, why);
  for (const [u] of GODAN) for (const e of godanTe(u, t)) add(e, u, type, V5, why);
  add(`っ${t}`, 'く', type, V5, why); // 行く: 行って
  add(`し${t}`, 'する', type, VS, why);
  add(`き${t}`, 'くる', type, VK, why);
  add(`来${t}`, '来る', type, VK, why);
  add(t === 'て' ? 'くて' : 'かった', 'い', type, ADJ, why);
}
add('たら', 'た', ANY, TA, 'conditional');
add('だら', 'だ', ANY, TA, 'conditional');
add('たり', 'た', ANY, TA, 'and so on');
add('だり', 'だ', ANY, TA, 'and so on');
add('ても', 'て', ANY, TE, 'even if');
add('でも', 'で', ANY, TE, 'even if');

// Helpers after the て-form, which themselves inflect.
for (const [after, from, why] of [
  ['いる', V1, 'ongoing'],
  ['る', V1, 'ongoing'], // 食べてる
  ['ある', V5, 'resulting state'],
  ['おく', V5, 'in advance'],
  ['とく', V5, 'in advance'], // 食べとく (contracted ておく; ending replaced below)
  ['しまう', V5, 'completely'],
  ['いく', V5, 'going on'],
  ['くる', VK, 'coming on'],
  ['みる', V1, 'try'],
  ['あげる', V1, 'for someone'],
  ['くれる', V1, 'for me'],
  ['もらう', V5, 'have done'],
  ['いただく', V5, 'have done'],
  ['くださる', V5, 'for me'],
  ['やる', V5, 'for someone'],
  ['ください', ANY, 'please'],
] as const) {
  if (after === 'とく') {
    add('とく', 'て', from, TE, why);
    add('どく', 'で', from, TE, why);
    continue;
  }
  add(`て${after}`, 'て', from, TE, why);
  add(`で${after}`, 'で', from, TE, why);
}
add('ちゃ', 'て', ANY, TE, 'ては'); // 食べちゃだめ
add('じゃ', 'で', ANY, TE, 'では');
add('ては', 'て', ANY, TE, 'ては');
add('では', 'で', ANY, TE, 'では');
add('ちゃう', 'て', V5, TE, 'completely');
add('じゃう', 'で', V5, TE, 'completely');

// Negative (inflects like an い-adjective: ない, なかった, なくて).
verbForms('negative', ADJ, { v1: 'ない', v5: (r) => r[1] + 'ない', vs: 'しない', vk: 'こない' });
verbForms('negative', ANY, { v1: 'ず', v5: (r) => r[1] + 'ず', vs: 'せず', vk: 'こず' });
verbForms('negative', ANY, { v1: 'ないで', v5: (r) => r[1] + 'ないで', vs: 'しないで', vk: 'こないで' });

// Potential, passive and causative (each becomes an ichidan verb).
verbForms('potential or passive', V1, { v1: 'られる', v5: (r) => r[3] + 'る', vs: 'できる', vk: 'こられる' });
verbForms('potential', V1, { v1: 'れる', v5: (r) => r[3] + 'る', vs: 'できる', vk: 'これる' }); // ら-less 見れる
verbForms('passive', V1, { v1: 'られる', v5: (r) => r[1] + 'れる', vs: 'される', vk: 'こられる' });
for (const row of GODAN) if (row[0] !== 'す') add(`${row[1]}される`, row[0], V1, V5, 'made to'); // 読まされる
verbForms('causative', V1, { v1: 'させる', v5: (r) => r[1] + 'せる', vs: 'させる', vk: 'こさせる' });

// Volitional, conditional and command forms (end of the word).
verbForms('volitional', ANY, { v1: 'よう', v5: (r) => r[4] + 'う', vs: 'しよう', vk: 'こよう' });
verbForms('if', ANY, { v1: 'れば', v5: (r) => r[3] + 'ば', vs: 'すれば', vk: 'くれば' });
verbForms('command', ANY, { v1: 'ろ', v5: (r) => r[3], vs: 'しろ', vk: 'こい' });

// い-adjectives.
add('く', 'い', ANY, ADJ, 'adverb');
add('くない', 'い', ADJ, ADJ, 'negative');
add('ければ', 'い', ANY, ADJ, 'if');
add('さ', 'い', ANY, ADJ, 'noun');
add('そう', 'い', ANY, ADJ, 'looks like');
add('すぎる', 'い', V1, ADJ, 'too');

// The copula (です and だ have no word class, so the result is read as anything). Without these
// a kana run finds a word across them: でし (弟子) in 学生でした.
add('でした', 'です', TA, ANY, 'past'); // TA too, so でしたら gets here
add('でしょう', 'です', ANY, ANY, 'probably');
add('だった', 'だ', TA, ANY, 'past');
add('だろう', 'だ', ANY, ANY, 'probably');
add('じゃない', 'だ', ADJ, ANY, 'negative'); // ADJ too, so じゃなかった gets here
add('ではない', 'だ', ADJ, ANY, 'negative');

// A noun with する (勉強する, 勉強して…).
add('する', '', VS, SURU_NOUN, 'する verb');

export const RULES: readonly Rule[] = rules;

/** Every way `text` could be a plain dictionary form, the text itself first. */
export function deinflect(text: string): Deinflection[] {
  const out: Deinflection[] = [{ term: text, type: ANY, reasons: [] }];
  const seen = new Map<string, number>([[`${text}\u0000${ANY}`, 0]]);
  for (let i = 0; i < out.length; i++) {
    const cur = out[i];
    if (cur.reasons.length >= 6) continue;
    for (const r of rules) {
      if (cur.type !== ANY && (cur.type & r.from) === 0) continue;
      if (!cur.term.endsWith(r.in)) continue;
      const term = cur.term.slice(0, cur.term.length - r.in.length) + r.out;
      if (!term) continue;
      const key = `${term}\u0000${r.to}`;
      if (seen.has(key)) continue;
      seen.set(key, out.length);
      out.push({ term, type: r.to, reasons: [r.why, ...cur.reasons] });
    }
  }
  return out;
}

/** The classes an entry's JMdict word classes allow it to be read as. */
export function entryTypes(classes: string): number {
  let t = 0;
  for (const c of classes.split(' ')) {
    if (c === 'v1') t |= V1;
    else if (c.startsWith('v5')) t |= V5;
    else if (c === 'vk') t |= VK;
    else if (c === 'vs-i' || c === 'vs-s') t |= VS;
    else if (c === 'vs') t |= SURU_NOUN;
    else if (c.startsWith('adj-i')) t |= ADJ;
  }
  return t;
}
