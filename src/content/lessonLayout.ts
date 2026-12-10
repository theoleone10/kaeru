/**
 * Splits a grammar point's prose fields into the pieces the lesson page lays out:
 * formula lines vs. labelled forms, and mistakes as ✗ → ✓ pairs. Pure, so it is tested
 * against every point in the curriculum.
 */

const CJK = /[ぁ-ゟ゠-ヿ一-鿿〜～]/;

export interface FormRow {
  label: string;
  form: string;
}

/** "Polite: 〜たいです" lines become table rows; the rest stay formula lines (chips). */
export function splitStructure(lines: string[]): { formula: string[]; forms: FormRow[] } {
  const formula: string[] = [];
  const forms: FormRow[] = [];
  for (const line of lines) {
    const m = line.match(/^([^:：+]{1,30})[:：]\s*(.+)$/);
    if (m && /[A-Za-z]/.test(m[1]) && CJK.test(m[2])) forms.push({ label: m[1].trim(), form: m[2].trim() });
    else formula.push(line);
  }
  return { formula, forms };
}

export interface Mistake {
  /** The wrong form, when the line shows one (the part marked ✗). */
  bad?: string;
  /** The right form, when the line shows one (after →). */
  good?: string;
  /** What the mistake is, in words. The whole line when it can't be split. */
  note: string;
}

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * "Using the dictionary form: 行くたい ✗ → 行きたい." → bad 行くたい, good 行きたい,
 * note "Using the dictionary form". Lines without exactly one ✗ on a Japanese phrase are
 * left whole in `note`.
 */
export function parseMistake(line: string): Mistake {
  const whole = { note: line };
  const parts = line.split('✗');
  if (parts.length !== 2) return whole;
  let head = parts[0].trim();
  let tail = parts[1].trim();
  let prefix = '';
  const colon = Math.max(head.lastIndexOf(': '), head.lastIndexOf('：'));
  if (colon >= 0) {
    prefix = head.slice(0, colon).trim();
    head = head.slice(colon + 1).trim();
  }
  const bad = head;
  if (!bad || !CJK.test(bad) || /[A-Za-z]{3,}/.test(bad)) return whole;

  let good: string | undefined;
  let rest = tail;
  let aside = '';
  const paren = tail.match(/^\(([^)]*)\)\s*(→.*)$/);
  if (paren) {
    aside = paren[1];
    tail = paren[2];
  }
  if (tail.startsWith('→')) {
    tail = tail.slice(1).trim();
    const cut = tail.search(/\s+[—(]|[.;,:]\s+[A-Za-z]|\.$/);
    good = (cut >= 0 ? tail.slice(0, cut) : tail).trim();
    rest = cut >= 0 ? tail.slice(cut) : '';
    if (!good || !CJK.test(good)) return whole;
  }
  const extra = rest
    .trim()
    .replace(/^[—–,;.:]\s*/, '')
    .replace(/^\((.*)\)\.?$/, '$1')
    .replace(/\.$/, '')
    .trim();
  const note = capitalize([prefix, aside, extra].filter(Boolean).join(' — '));
  return { bad, good, note };
}

/** The first paragraph of the explanation is shown; the rest is folded away. */
export function splitExplanation(text: string): { lead: string; more: string[] } {
  const paras = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return { lead: paras[0] ?? '', more: paras.slice(1) };
}
