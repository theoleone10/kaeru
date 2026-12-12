import { deinflect, entryTypes } from './deinflect';

/*
 * Word lookup for press-and-hold: a JMdict word list (scripts/make-dictionary.py) with the
 * words found longest first, after undoing verb and adjective endings. Pure: the data is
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

/** How well an entry fits text written this way (lower is better). */
function fit(m: Match, text: string, hint?: string): number {
  const { entry } = m;
  let score = entry.rank;
  const kanaText = !hasKanji(text);
  if (kanaText && entry.forms.length > 0 && !entry.usuallyKana) score += 60; // はし is more likely a kana word than 箸 written out
  if (hint && !entry.readings.some((r) => r.text.startsWith(hint))) score += 120; // the furigana says it's read another way
  score += m.reasons.length * 2;
  return score;
}

/** Every dictionary word `text` can be read as, best first. */
export function lookup(dict: Dictionary, text: string, hint?: string): Match[] {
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
  return [...found.values()].sort((a, b) => fit(a, text, hint) - fit(b, text, hint) || a.entry.id - b.entry.id);
}

/** Split text into words, longest dictionary match first, left to right. */
export function segment(dict: Dictionary, text: string, hintAt?: (start: number) => string | undefined): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < text.length) {
    if (!isJapaneseChar(text[i])) {
      let j = i + 1;
      while (j < text.length && !isJapaneseChar(text[j])) j++;
      out.push({ start: i, end: j, text: text.slice(i, j), matches: [] });
      i = j;
      continue;
    }
    let token: Token | null = null;
    for (let len = Math.min(SCAN, text.length - i); len >= 1; len--) {
      const s = text.slice(i, i + len);
      if (![...s].every(isJapaneseChar)) continue;
      const matches = lookup(dict, s, hintAt?.(i));
      if (matches.length) {
        token = { start: i, end: i + len, text: s, matches };
        break;
      }
    }
    token ??= { start: i, end: i + 1, text: text[i], matches: [] };
    out.push(token);
    i = token.end;
  }
  return out;
}

export interface WordAt {
  /** The word the pressed character belongs to. */
  word: Token;
  /** Other words that also cover it (longer or shorter readings of the same spot). */
  others: Token[];
}

/** The word under character `index` of `text`, and the other words it could be part of. */
export function wordAt(dict: Dictionary, text: string, index: number, hintAt?: (start: number) => string | undefined): WordAt | null {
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
export function readingFor(entry: Entry, form: string | null, hint?: string): string {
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
export function cardFor(m: Match, hint?: string): WordCard {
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
  const reading = hasKanji(word) ? readingFor(entry, entry.forms.includes(word) ? word : null, word === key ? hint : key) : '';
  return { word, reading, meaning: entry.senses.slice(0, 3).join('; ') };
}
