// Reads graded gold sheets back (spec 7.7): usage 08_gold_import.ts <graded.csv>… (CSV downloaded from Sheets).
// Writes data/gold-graded.jsonl (a later import of the same row replaces the earlier one) and out/gold-recheck.csv,
// the rows to look at again: the grader was unsure, a correct sentence marked unnatural, or the grade disagrees with
// the pipeline's label. Prints how often the grader agreed with each kind of pipeline row and which rules failed.
// A graded recheck sheet (it has a why column) is imported the same way; its grades are final and leave the recheck list.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { p, readJsonl, writeJsonl, warn } from '../src/lib';
import { SHEET_COLUMNS, parseCsv, readGrade, recheckReasons, sameSentence, toCsv, type GoldKey, type Graded } from '../src/gold';

const files = process.argv.slice(2);
assert(files.length, 'usage: 08_gold_import.ts <graded.csv>…');
const recheckFile = p('out/gold-recheck.csv');
assert(!files.some((f) => path.resolve(f) === recheckFile), 'import a copy of out/gold-recheck.csv, not the file itself: this run rewrites it');
const cards = new Map(readJsonl(p('data/cards.jsonl')).map((c) => [c.point_id, c]));

const keys = new Map<string, GoldKey>();
for (const f of fs.readdirSync(p('out')).filter((f) => /^gold-sheet.*-key\.jsonl$/.test(f)))
  for (const k of readJsonl<GoldKey>(p(`out/${f}`))) keys.set(k.sheet_id, k);
assert(keys.size, 'no out/gold-sheet*-key.jsonl; make the sheet with 07_gold_sheet.ts first');

type Row = Omit<GoldKey, 'error_type'> & Graded & { label_error_type: string | null; recheck: string[]; rechecked?: boolean };
const gradedFile = p('data/gold-graded.jsonl');
const graded = new Map<string, Row>(fs.existsSync(gradedFile) ? readJsonl<Row>(gradedFile).map((r) => [r.sheet_id, r]) : []);
const problems: string[] = [];
let read = 0;

for (const f of files) {
  const [head, ...body] = parseCsv(fs.readFileSync(f, 'utf8'));
  const col = Object.fromEntries(SHEET_COLUMNS.map((c) => [c, head.map((h) => h.trim().toLowerCase()).indexOf(c)]));
  const missing = SHEET_COLUMNS.filter((c) => col[c] < 0);
  assert(!missing.length, `${f}: missing columns ${missing.join(', ')}`);
  const isRecheck = head.map((h) => h.trim().toLowerCase()).includes('why');
  for (const cells of body) {
    const get = Object.fromEntries(SHEET_COLUMNS.map((c) => [c, cells[col[c]] ?? '']));
    const key = keys.get(get.id.trim());
    if (!key) { problems.push(`${f}: id ${get.id} is not in any key file`); continue; }
    if (!sameSentence(get.sentence, key.text)) { problems.push(`${key.sheet_id}: the sentence was edited in the sheet; grade the original`); continue; }
    const g = readGrade(get);
    if (typeof g === 'string') { if (g !== 'not graded') problems.push(`${key.sheet_id}: ${g}`); continue; }
    if (!isRecheck && graded.get(key.sheet_id)?.rechecked) { problems.push(`${key.sheet_id}: already rechecked; the recheck grade is kept`); continue; }
    graded.set(key.sheet_id, { ...key, label_error_type: key.error_type, ...g, recheck: isRecheck ? [] : recheckReasons(key, g), ...(isRecheck ? { rechecked: true } : {}) });
    read++;
  }
}

const rows = [...graded.values()].sort((a, b) => (a.sheet_id < b.sheet_id ? -1 : 1));
writeJsonl(gradedFile, rows);
const recheck = rows.filter((r) => r.recheck.length);
fs.writeFileSync(recheckFile, toCsv([[...SHEET_COLUMNS, 'why'], ...recheck.map((r) => {
  const c = cards.get(r.point_id);
  return [r.sheet_id, c?.title ?? r.point_id, c?.meaning ?? '', r.text, r.verdict, r.error_type ?? '', r.natural ?? '', r.comment, r.recheck.join('; ')];
})]));

const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : '-');
console.log(`read ${read} graded rows; gold-graded has ${rows.length} of ${keys.size}; ${recheck.length} to recheck (out/gold-recheck.csv)`);
for (const pr of problems) warn(pr);
for (const kind of ['kaeru', 'D4', 'C3', 'tatoeba', 'tatoeba-D4']) {
  const k = rows.filter((r) => r.kind === kind);
  if (!k.length) continue;
  const agree = k.filter((r) => r.verdict === r.label).length;
  const both = k.filter((r) => r.label === 'incorrect' && r.verdict === 'incorrect');
  console.log(`${kind}: label agreement ${pct(agree, k.length)} of ${k.length}` +
    (both.length ? `, error type agreement ${pct(both.filter((r) => r.error_type === r.label_error_type).length, both.length)}` : ''));
}
// Rules: a corruption the grader calls correct means the rule failed (spec 7.5: turn off rules above 10%).
const byRule = new Map<string, { n: number; bad: number }>();
for (const r of rows.filter((r) => r.rule_id)) {
  const s = byRule.get(r.rule_id!) ?? byRule.set(r.rule_id!, { n: 0, bad: 0 }).get(r.rule_id!)!;
  s.n++;
  if (r.verdict === 'correct') s.bad++;
}
const failing = [...byRule].filter(([, s]) => s.bad).sort((a, b) => b[1].bad / b[1].n - a[1].bad / a[1].n);
if (failing.length) console.log('rules with corruptions graded correct:\n' + failing.map(([id, s]) => `  ${id} ${s.bad}/${s.n}`).join('\n'));
const learners = rows.filter((r) => r.kind === 'learner');
if (learners.length) console.log(`learner sentences: ${learners.length}, graded correct ${pct(learners.filter((r) => r.verdict === 'correct').length, learners.length)}`);
