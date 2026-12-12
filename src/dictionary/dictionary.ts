import { deinflect, entryTypes, W } from './deinflect';

/*
 * Word lookup for press-and-hold: a JMdict word list (scripts/make-dictionary.py), a sentence
 * split into the fewest words (longest first on ties) after undoing verb and adjective endings,
 * with furigana picking among readings. Pure: the data is
 * handed in, so tests use it straight from the file and the app loads it once (load.ts).
 */

/** [written forms, readings, senses, word classes, rank, flags], as make-dictionary.py writes them. */
export type RawEntry = [string, string, string[], string, number, string];
export interface RawDictionary {
  source: string;
  entries: RawEntry[];
}

export interface Reading {
  text: string;
  /** Indexes of the written forms this reading goes with (null: all of them). */
  only: number[] | null;
  /** Never written with the kanji forms. */
  noKanji: boolean;
}

export interface Entry {
  id: number;
  forms: string[];
  readings: Reading[];
  senses: string[];
  types: number;
  /** Lower is more common. */
  rank: number;
  /** Usually written in kana alone. */
  usuallyKana: boolean;
}

export interface Dictionary {
  entries: Entry[];
  /** Written form or reading → entry ids. */
  index: Map<string, number[]>;
  maxLength: number;
}

export interface Match {
  entry: Entry;
  /** The dictionary form the text was read as (a written form or a reading of `entry`). */
  key: string;
  /** Endings undone to get there ("past", "polite"). */
  reasons: string[];
}

export interface Token {
  start: number;
  end: number;
  text: string;
  /** Best first; empty for text that isn't a word (punctuation, Latin letters, unknown kanji). */
  matches: Match[];
}

const JAPANESE = /[ぁ-ゖゝ-ゟァ-ヺー-ヿ㐀-䶿一-鿿豈-﫿々〆ヵヶ]/;
const KANJI = /[㐀-䶿一-鿿豈-﫿々]/;
const MAX_WORD = 16;
/** Longest stretch of text tried as one word (inflected words run longer than their dictionary form). */
const SCAN = 22;

export const isJapaneseChar = (ch: string) => JAPANESE.test(ch);
export const hasKanji = (s: string) => KANJI.test(s);

export function buildDictionary(raw: RawDictionary): Dictionary {
  const entries: Entry[] = [];
  const index = new Map<string, number[]>();
  let maxLength = 1;
  const put = (key: string, id: number) => {
    if (!key) return;
    const list = index.get(key);
    if (!list) index.set(key, [id]);
    else if (!list.includes(id)) list.push(id);
    maxLength = Math.max(maxLength, key.length);
  };
  raw.entries.forEach(([forms, readings, senses, classes, rank, flags], id) => {
    const entry: Entry = {
      id,
      forms: forms ? forms.split('|') : [],
      readings: readings.split('|').map((r) => {
        const [text, at] = r.split('@');
        return { text, only: at && at !== '-' ? at.split(',').map(Number) : null, noKanji: at === '-' };
      }),
      senses,
      types: entryTypes(classes),
      rank,
      usuallyKana: flags.includes('k'),
    };
    entries.push(entry);
    for (const f of entry.forms) put(f, id);
    for (const r of entry.readings) put(r.text, id);
  });
  return { entries, index, maxLength: Math.min(maxLength, MAX_WORD) };
}

/** Furigana where a word starts: the ruby group's reading and how many characters of the text it covers. */
export interface Hint {
  reading: string;
  length: number;
}
/** A hint as a bare reading (no okurigana check) or with the ruby group's length. */
export type HintInput = string | Hint;
export type HintAt = (start: number) => HintInput | undefined;

const asHint = (hint?: HintInput): Hint | undefined => (hint === undefined || hint === '' ? undefined : typeof hint === 'string' ? { reading: hint, length: 0 } : hint);
const hintReading = (hint?: HintInput) => asHint(hint)?.reading;

/**
 * Kana words that are far more common than other words read the same way, though the word
 * list's ranks (newspaper frequency) say otherwise: いる is 居る, not 要る; なる is 成る, not 生る.
 */
const CORE_KANA: Record<string, string> = {
  いる: '居る',
  なる: '成る',
  ある: '有る',
  いく: '行く',
  くれる: '呉れる',
  おく: '置く',
  みる: '見る',
  もらう: '貰う',
  しまう: '仕舞う',
  あげる: '上げる',
  できる: '出来る',
  ところ: '所',
  とき: '時',
  よい: '良い',
};
const isCore = (m: Match) => !hasKanji(m.key) && CORE_KANA[m.key] !== undefined && m.entry.forms.includes(CORE_KANA[m.key]);
/** Written in kana as a matter of course (particles, katakana words, words usually in kana). */
const kanaWord = (m: Match) => m.entry.forms.length === 0 || m.entry.usuallyKana || isCore(m);

/**
 * The reading furigana gives a dictionary form: the ruby group's reading plus the kana that follow
 * it in the form (とめる for 止める under {止|と}). 来る reads き or こ in its forms, く in the dictionary.
 */
function hintedReading(entry: Entry, key: string, h: Hint): Hint {
  const reading = entry.types & W.VK && /^[きこ]/.test(h.reading) ? `く${h.reading.slice(1)}` : h.reading;
  let end = h.length;
  if (end <= 0 || end > key.length) return { reading, length: h.length };
  while (end < key.length && !hasKanji(key[end])) end++;
  return { reading: reading + key.slice(h.length, end), length: h.length };
}

/**
 * How far the furigana disagrees with a match: 0 fits, 1 the kana after the ruby group don't
 * (止める read とどめる over {止|と}める), 2 no reading starts with the furigana at all.
 */
function hintMiss(m: Match, text: string, hint?: HintInput): number {
  const h = asHint(hint);
  if (!h) return 0;
  const base = hintedReading(m.entry, '', { reading: h.reading, length: 0 }).reading;
  const readings = m.entry.readings.filter((r) => r.text.startsWith(base));
  if (!readings.length) return 2;
  // Only when the dictionary form starts with the ruby group's own text (止める for 止めた).
  if (h.length > 0 && m.key.startsWith(text.slice(0, h.length))) {
    const want = hintedReading(m.entry, m.key, h).reading;
    if (want !== base && !readings.some((r) => r.text.startsWith(want))) return 1;
  }
  return 0;
}

/** How well an entry fits text written this way (lower is better). */
function fit(m: Match, text: string, hint?: HintInput): number {
  const { entry } = m;
  // Ranks only order newspaper words (1–48); other common words are 50. Among common words
  // they're a light tie-break, so an undone ending (売れる read as 売る) costs far more.
  let score = entry.rank <= 50 ? entry.rank / 5 : 30;
  const kanaText = !hasKanji(text);
  if (isCore(m)) score -= 8;
  else if (kanaText && entry.forms.length > 0 && !entry.usuallyKana) score += 60; // はし is more likely a kana word than 箸 written out
  const miss = hintMiss(m, text, hint);
  if (miss === 2) score += 120; // the furigana says it's read another way
  else if (miss === 1) score += 40;
  score += m.reasons.length * 25;
  return score;
}

/** Every dictionary word `text` can be read as, best first. */
export function lookup(dict: Dictionary, text: string, hint?: HintInput): Match[] {
  if (!text || !isJapaneseChar(text[0])) return [];
  const found = new Map<number, Match>();
  // Text ending in kanji has no ending to undo.
  const forms = KANJI.test(text[text.length - 1]) ? [{ term: text, type: 0, reasons: [] as string[] }] : deinflect(text);
  for (const d of forms) {
    for (const id of dict.index.get(d.term) ?? []) {
      const entry = dict.entries[id];
      if (d.type !== 0 && (entry.types & d.type) === 0) continue;
      const prev = found.get(id);
      if (!prev || prev.reasons.length > d.reasons.length) found.set(id, { entry, key: d.term, reasons: d.reasons });
    }
  }
  const scored = [...found.values()].map((m) => ({ m, s: fit(m, text, hint) }));
  return scored.sort((a, b) => a.s - b.s || a.m.entry.id - b.m.entry.id).map((x) => x.m);
}

/**
 * The words that can start at `i`, longest first. Where furigana starts at `i`, a stretch whose
 * words are all read another way doesn't count ({今日|きょう}は is 今日 + は, not 今日は "hello"),
 * unless no stretch fits it.
 */
function candidatesAt(dict: Dictionary, text: string, i: number, hint?: HintInput): Token[] {
  const all: Token[] = [];
  for (let len = Math.min(SCAN, text.length - i); len >= 1; len--) {
    const s = text.slice(i, i + len);
    if (![...s].every(isJapaneseChar)) continue;
    const matches = lookup(dict, s, hint);
    if (matches.length) all.push({ start: i, end: i + len, text: s, matches });
  }
  if (!asHint(hint)) return all;
  const fitting = all
    .map((t) => ({ ...t, matches: t.matches.filter((m) => hintMiss(m, t.text, hint) === 0) }))
    .filter((t) => t.matches.length > 0);
  return fitting.length ? fitting : all;
}

/** Kana that only spell words usually written in kanji (がい 害 in 友達がいます). */
const kanjiWordInKana = (t: Token) => !hasKanji(t.text) && !t.matches.some(kanaWord);

/** Kana that stand alone (particles, だ, the prefixes お and ご); other lone kana are usually a piece of a longer word. */
const LONE_KANA = new Set([...'はがをにでとものへやかよねなさしわぞだおご']);

/**
 * What a word costs in `segment`: each word 1, so fewer, longer words win. A kanji word spelled
 * in kana costs more (an inflected one more still: verbs keep their kanji), but less than two
 * words, so はなちゃん is still 花 + ちゃん; so does a lone kana that isn't a particle (あと + は,
 * not あ + とは).
 */
function wordCost(t: Token): number {
  if (!t.matches.length) return 2.5;
  if (kanjiWordInKana(t)) return t.matches.some((m) => m.reasons.length === 0) ? 1.75 : 2.25;
  if (t.text.length === 1 && !hasKanji(t.text) && !LONE_KANA.has(t.text)) return 1.75;
  return 1;
}

/**
 * Split text into words: the fewest words that cover it, a kanji word spelled in kana costing a
 * little more (so 友達がいます is が + います, not がい 害 + ます), ties going to the longest word first.
 */
export function segment(dict: Dictionary, text: string, hintAt?: HintAt): Token[] {
  const n = text.length;
  const cost = new Array<number>(n + 1).fill(Infinity);
  const pick = new Array<Token | null>(n + 1).fill(null);
  cost[n] = 0;
  for (let i = n - 1; i >= 0; i--) {
    if (!isJapaneseChar(text[i])) {
      let j = i + 1;
      while (j < n && !isJapaneseChar(text[j])) j++;
      pick[i] = { start: i, end: j, text: text.slice(i, j), matches: [] };
      cost[i] = cost[j];
      continue;
    }
    const cands = candidatesAt(dict, text, i, hintAt?.(i));
    if (!cands.length) cands.push({ start: i, end: i + 1, text: text[i], matches: [] });
    for (const t of cands) {
      const c = wordCost(t) + cost[t.end];
      if (c < cost[i] - 1e-9) {
        cost[i] = c;
        pick[i] = t;
      }
    }
  }
  const out: Token[] = [];
  for (let i = 0; i < n; i = pick[i]!.end) out.push(pick[i]!);
  return out;
}

export interface WordAt {
  /** The word the pressed character belongs to. */
  word: Token;
  /** Other words that also cover it (longer or shorter readings of the same spot). */
  others: Token[];
}

/** The word under character `index` of `text`, and the other words it could be part of. */
export function wordAt(dict: Dictionary, text: string, index: number, hintAt?: HintAt): WordAt | null {
  if (index < 0 || index >= text.length) return null;
  const tokens = segment(dict, text, hintAt);
  const word = tokens.find((t) => t.start <= index && index < t.end);
  if (!word) return null;
  const others: Token[] = [];
  const seen = new Set(word.matches.map((m) => m.entry.id));
  for (let start = index; start >= Math.max(0, index - dict.maxLength); start--) {
    if (!isJapaneseChar(text[start])) break;
    for (let end = Math.min(text.length, start + SCAN); end > index; end--) {
      const s = text.slice(start, end);
      if (![...s].every(isJapaneseChar)) continue;
      const matches = lookup(dict, s, hintAt?.(start)).filter((m) => !seen.has(m.entry.id));
      if (!matches.length) continue;
      matches.forEach((m) => seen.add(m.entry.id));
      others.push({ start, end, text: s, matches });
    }
  }
  others.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  return { word, others: others.slice(0, 8) };
}

/** The reading to show with a written form, preferring one that starts with `hint`. */
export function readingFor(entry: Entry, form: string | null, hintInput?: HintInput): string {
  const hint = hintReading(hintInput);
  const i = form ? entry.forms.indexOf(form) : -1;
  const fits = entry.readings.filter((r) => (i < 0 ? true : !r.noKanji && (r.only === null || r.only.includes(i))));
  const list = fits.length ? fits : entry.readings;
  return (hint && list.find((r) => r.text.startsWith(hint))?.text) || list[0]?.text || '';
}

export interface WordCard {
  word: string;
  reading: string;
  meaning: string;
}

/**
 * What goes on a card for a match: the written form (kanji where the word is usually written
 * with them), its reading (empty when the word is written in kana) and the first senses.
 */
export function cardFor(m: Match, hintInput?: HintInput): WordCard {
  const hint = hintReading(hintInput);
  const { entry, key } = m;
  const asForm = entry.forms.includes(key) ? key : null;
  let word: string;
  if (asForm) word = asForm;
  else if (entry.forms.length && !entry.usuallyKana) {
    // Kana text for a word usually written in kanji: show the kanji that go with this reading.
    const r = entry.readings.find((x) => x.text === key);
    const idx = r && !r.noKanji ? (r.only?.[0] ?? 0) : -1;
    word = idx >= 0 ? entry.forms[idx] : key;
  } else word = key;
  const h = asHint(hintInput);
  // Furigana over the word itself picks its reading, with the kana after the ruby group when given.
  const wanted = word === key ? (h ? hintedReading(entry, key, h).reading : hint) : key;
  const form = entry.forms.includes(word) ? word : null;
  let reading = '';
  if (hasKanji(word)) {
    reading = readingFor(entry, form, wanted);
    if (wanted && hint && wanted !== hint && !reading.startsWith(wanted)) reading = readingFor(entry, form, hint);
  }
  return { word, reading, meaning: entry.senses.slice(0, 3).join('; ') };
}
