import pointsFile from '../../content/sentences/points.json';
import { getPoint } from '../content/loader';

export type PrecheckError =
  | 'too_short'
  | 'too_long'
  | 'not_japanese'
  | 'missing_target'
  | 'only_target'
  | 'copied'
  | 'multiple';

interface PointConfig {
  target_forms: string[];
  sentence_prompts?: string[];
  accept_note?: string;
  two_sentences?: boolean;
}

const CONFIG = (pointsFile as { points: Record<string, PointConfig> }).points;

export function pointConfig(id: string): PointConfig | undefined {
  return CONFIG[id];
}

const patternCache = new Map<string, RegExp[]>();
function patterns(id: string): RegExp[] {
  let p = patternCache.get(id);
  if (!p) {
    p = (CONFIG[id]?.target_forms ?? []).map((src) => new RegExp(src, 'u'));
    patternCache.set(id, p);
  }
  return p;
}

const stripPatternCache = new Map<string, RegExp[]>();
function stripPatterns(id: string): RegExp[] {
  let p = stripPatternCache.get(id);
  if (!p) {
    // Convert positive lookaheads into consuming groups so split patterns like さえ(?=…ば) strip completely.
    p = (CONFIG[id]?.target_forms ?? []).map((src) => new RegExp(src.replace(/\(\?=/g, '(?:'), 'gu'));
    stripPatternCache.set(id, p);
  }
  return p;
}

function stripMatches(s: string, re: RegExp): string {
  re.lastIndex = 0;
  let out = '';
  let pos = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    let start = m.index;
    let end = start + m[0].length;
    // Prefer the innermost match so wildcard patterns like お…する don't swallow an earlier お-noun.
    while (start + 1 < end) {
      re.lastIndex = start + 1;
      const inner = re.exec(s);
      if (inner && inner.index + inner[0].length <= end) {
        start = inner.index;
        end = inner.index + inner[0].length;
      } else {
        break;
      }
    }
    out += s.slice(pos, start);
    pos = end;
    re.lastIndex = end;
  }
  return out + s.slice(pos);
}

/** Full-width ASCII → half-width, half-width katakana kept, zero-width removed, spaces trimmed. */
export function normalizeSentence(text: string): string {
  return text
    .replace(/[​-‍﻿]/g, '')
    .replace(/[！-～]/g, (c) => {
      const ch = String.fromCharCode(c.charCodeAt(0) - 0xfee0);
      // Keep Japanese sentence punctuation in its full-width form.
      return '!?'.includes(ch) ? c : ch;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

const JAPANESE = /[぀-ヿ㐀-䶿一-鿿　-〿！-／：-？ー]/u;
const KANJI = /[㐀-䶿一-鿿]/u;
const ENDERS = /[。！？!?]/u;
const STRIP_PUNCT = /[\s。、！？!?「」『』（）()]/gu;
const REPEATED_KANA = /^([ぁ-んァ-ヶー])\1+$/u;
const GOJUON = [
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん',
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン',
];

// Reject repeated-kana or sequential gojūon keyboard-mash filler (e.g. ああああ, あいうえお).
function isKeyboardMash(text: string, remainder: string): boolean {
  if (REPEATED_KANA.test(remainder)) return true;
  for (const table of GOJUON) {
    let prev = -2;
    let run = 0;
    for (const ch of text) {
      const idx = table.indexOf(ch);
      if (idx >= 0) {
        run = idx === prev + 1 ? run + 1 : 1;
        if (run >= 5) return true;
        prev = idx;
      } else {
        prev = -2;
        run = 0;
      }
    }
  }
  return false;
}

/**
 * Where the point's grammar sits in a sentence, as [start, end) in UTF-16 units, to highlight it.
 * The earliest match wins, narrowed to its innermost match like stripMatches. Null if none.
 */
export function targetSpan(id: string, text: string): [number, number] | null {
  let best: [number, number] | null = null;
  for (const re of stripPatterns(id)) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null && m[0].length === 0) re.lastIndex++;
    if (!m) continue;
    let start = m.index;
    let end = start + m[0].length;
    while (start + 1 < end) {
      re.lastIndex = start + 1;
      const inner = re.exec(text);
      if (inner && inner[0].length > 0 && inner.index + inner[0].length <= end) {
        start = inner.index;
        end = inner.index + inner[0].length;
      } else break;
    }
    re.lastIndex = 0;
    if (!best || start < best[0]) best = [start, end];
  }
  return best;
}

export function usesTarget(id: string, text: string): boolean {
  return patterns(id).some((re) => re.test(text));
}

/** Characters shared in order, as a share of the longer string (cheap near-copy check). */
function overlap(a: string, b: string): number {
  const strip = (s: string) => s.replace(/[\s。、！？!?「」]/g, '');
  const x = strip(a);
  const y = strip(b);
  if (!x || !y) return 0;
  const dp = new Array(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    let prev = 0;
    for (let j = 1; j <= y.length; j++) {
      const tmp = dp[j];
      dp[j] = x[i - 1] === y[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[y.length] / Math.max(x.length, y.length);
}

const hasMore = (tail: string) => tail.replace(/[。！？!?」』）)\s]/g, '').length > 0;
const CLOSERS = /^[」』）)\s]*/u;

/**
 * Points marked two_sentences (sentence conjunctions such as でも, そして) may be answered as a pair:
 * exactly two sentences, the second opening with a target form, as in 部屋は広いです。でも、少し暗いです。
 * Every other point still takes one sentence.
 */
function isLinkedPair(id: string, text: string, firstEnd: number): boolean {
  if (!CONFIG[id]?.two_sentences) return false;
  if (text.slice(0, firstEnd).replace(STRIP_PUNCT, '').length < 2) return false;
  const second = text.slice(firstEnd + 1).replace(CLOSERS, '');
  const end = second.search(ENDERS);
  if (end >= 0 && hasMore(second.slice(end + 1))) return false;
  return patterns(id).some((re) => re.exec(second)?.index === 0);
}

/** Instant checks before the model. Returns the first problem, or null if the sentence can be graded. */
export function precheck(id: string, raw: string): PrecheckError | null {
  const text = normalizeSentence(raw);
  const chars = [...text.replace(/\s/g, '')];
  if (chars.length < 4) return 'too_short';
  if (chars.length > 80) return 'too_long';
  const jp = chars.filter((c) => JAPANESE.test(c)).length;
  if (jp / chars.length < 0.6) return 'not_japanese';
  const firstEnd = text.search(ENDERS);
  if (firstEnd >= 0 && hasMore(text.slice(firstEnd + 1)) && !isLinkedPair(id, text, firstEnd)) return 'multiple';
  if (!usesTarget(id, text)) return 'missing_target';
  let rest = text;
  for (const re of stripPatterns(id)) rest = stripMatches(rest, re);
  rest = rest.replace(STRIP_PUNCT, '');
  if (([...rest].length < 3 && !KANJI.test(rest)) || isKeyboardMash(text.replace(STRIP_PUNCT, ''), rest)) {
    return 'only_target';
  }
  const point = getPoint(id);
  if (point?.examples.some((e) => overlap(e.japanese, text) >= 0.9)) return 'copied';
  return null;
}
