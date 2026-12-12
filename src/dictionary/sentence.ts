import { parseFurigana, plainText } from '../content/furigana';
import type { Hint } from './dictionary';

/*
 * The sentence a word was pressed in, as `{漢字|かんじ}` markup (or plain text): its plain text,
 * the furigana at a spot (to pick the right reading), and the sentence as card HTML with the
 * word in bold.
 */

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function sentenceText(markup: string): string {
  return plainText(parseFurigana(markup));
}

/** The furigana of the ruby group that starts at character `start`, if there is one. */
export function furiganaAt(markup: string): (start: number) => string | undefined {
  const starts = new Map<number, string>();
  let pos = 0;
  for (const t of parseFurigana(markup)) {
    if (t.reading) starts.set(pos, t.reading);
    pos += t.text.length;
  }
  return (start) => starts.get(start);
}

/**
 * The ruby group that starts at character `start`, if there is one: its reading and length, so
 * the dictionary can also check the kana after it ({止|と}める is とめる, not とどめる).
 */
export function rubyAt(markup: string): (start: number) => Hint | undefined {
  const starts = new Map<number, Hint>();
  let pos = 0;
  for (const t of parseFurigana(markup)) {
    if (t.reading) starts.set(pos, { reading: t.reading, length: t.text.length });
    pos += t.text.length;
  }
  return (start) => starts.get(start);
}

/** The sentence as card HTML: ruby for its furigana, `<b>` around characters start–end. */
export function exampleHtml(markup: string, start: number, end: number): string {
  const ruby = (text: string, reading?: string) => (reading ? `<ruby>${escapeHtml(text)}<rt>${escapeHtml(reading)}</rt></ruby>` : escapeHtml(text));
  const parts: { html: string; bold: boolean }[] = [];
  let pos = 0;
  for (const t of parseFurigana(markup)) {
    const a = pos;
    const b = pos + t.text.length;
    pos = b;
    if (t.reading) {
      // A ruby group stays whole: bold if the word touches it.
      parts.push({ html: ruby(t.text, t.reading), bold: a < end && b > start });
      continue;
    }
    const cuts = [a, Math.min(Math.max(start, a), b), Math.min(Math.max(end, a), b), b];
    for (let i = 0; i < 3; i++) {
      if (cuts[i + 1] > cuts[i]) parts.push({ html: escapeHtml(t.text.slice(cuts[i] - a, cuts[i + 1] - a)), bold: i === 1 });
    }
  }
  let html = '';
  let open = false;
  for (const p of parts) {
    if (p.bold !== open) {
      html += p.bold ? '<b>' : '</b>';
      open = p.bold;
    }
    html += p.html;
  }
  return open ? `${html}</b>` : html;
}
