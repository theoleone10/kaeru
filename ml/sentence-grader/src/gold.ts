// Gold set (spec 7.7): CSV in and out for the native speaker's sheet, and the checks on a graded row.

export const SHEET_COLUMNS = ['id', 'point', 'meaning', 'sentence', 'verdict', 'error_type', 'natural', 'comment'] as const;
export const ERROR_TYPES = ['missing_target', 'connection', 'meaning', 'register', 'particle', 'lookalike', 'ungrammatical', 'unnatural'];

/** One row of a sheet's key file: what the sheet row is, kept out of the sheet so grading stays blind. */
export interface GoldKey {
  sheet_id: string;
  part: 'pipeline' | 'learners';
  kind: 'kaeru' | 'D4' | 'C3' | 'tatoeba' | 'tatoeba-D4' | 'learner';
  point_id: string;
  text: string;
  label: 'correct' | 'incorrect' | null; // the pipeline's label; null for learner sentences
  error_type: string | null;
  rule_id?: string;
  source_id?: string;
}

export interface Graded {
  verdict: 'correct' | 'incorrect';
  error_type: string | null;
  natural: number | null;
  comment: string;
}

// A cell starting with = + - @ is turned into text, so Sheets never runs it as a formula.
const cell = (s: unknown) => `"${String(s).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;

/** Whether a sentence read back from a sheet is the one written to it (Sheets may keep or drop the ' that cell() adds). */
export const sameSentence = (fromSheet: string, text: string) => fromSheet.trim().replace(/^'(?=[=+\-@])/, '') === text;

/** CSV for Google Sheets: BOM so the Japanese opens as UTF-8, CRLF line ends. */
export function toCsv(rows: unknown[][]): string {
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** RFC 4180 CSV as Sheets exports it: quoted cells, "" for a quote, CRLF or LF, optional BOM. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** Reads one graded row. Returns the grade, or the reason it can't be used yet. */
export function readGrade(cells: Record<string, string>): Graded | string {
  const verdict = cells.verdict.trim().toLowerCase();
  const other = [cells.error_type, cells.natural, cells.comment].some((c) => c.trim());
  if (!verdict) return other ? 'filled in but no verdict' : 'not graded';
  if (verdict !== 'correct' && verdict !== 'incorrect') return `verdict "${cells.verdict}" is not correct/incorrect`;
  const type = cells.error_type.trim().toLowerCase() || null;
  if (verdict === 'incorrect' && !type) return 'incorrect without an error_type';
  if (verdict === 'correct' && type) return 'correct with an error_type';
  if (type && !ERROR_TYPES.includes(type)) return `error_type "${cells.error_type}" is not one of ${ERROR_TYPES.join('|')}`;
  const nat = cells.natural.trim();
  if (nat && !['1', '2', '3'].includes(nat)) return `natural "${nat}" is not 1, 2 or 3`;
  return { verdict, error_type: type, natural: nat ? Number(nat) : null, comment: cells.comment.trim() };
}

/** Why a graded row should get a second look (spec 7.7: rows the grader is unsure about are double-checked). */
export function recheckReasons(key: GoldKey, g: Graded): string[] {
  const out: string[] = [];
  if (/[?？]|unsure|not sure|分からな|わからな|微妙/i.test(g.comment)) out.push('grader unsure');
  if (g.verdict === 'correct' && g.natural === 1) out.push('correct but marked unnatural');
  if (key.label && key.label !== g.verdict) out.push('disagrees with the pipeline label');
  return out;
}
