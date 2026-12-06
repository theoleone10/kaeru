// Makes the blind native-speaker sheet for the gold test set (spec 7.7). Two parts, each its own sheet:
//   (default)                 1,500 pipeline rows: 300 Kaeru examples, 300 corruptions, 300 C3, and 300 Tatoeba positives
//                             from non-pilot points plus one corruption of each.
//   --learners <backup.json>… up to 500 sentences learners wrote, read from the sentence_attempts of Kaeru backup files.
// Writes out/gold-sheet[-learners].csv (for Sheets) and its key, and adds the sentences to data/gold.jsonl at once,
// so 06_split keeps them out of training from now on. Never shown to Claude sessions.
import fs from 'node:fs';
import assert from 'node:assert';
import { byHash, config, fairSample, groupKey, hashKey, p, pilotIds, readJsonl, warn } from '../src/lib';
import { normalizeSentence } from '../../../src/sentence/precheck';
import { SHEET_COLUMNS, toCsv, type GoldKey } from '../src/gold';

const PER = 300;
const LEARNERS = 500;

const cards = new Map(readJsonl(p('data/cards.jsonl')).map((c) => [c.point_id, c]));
const goldFile = p(config.paths.gold);
const already = fs.existsSync(goldFile) ? readJsonl<{ sheet_id: string; part: string; text: string }>(goldFile) : [];
const taken = new Set(already.map((g) => g.text));
const pick = <T extends { text: string }>(rows: T[], n: number, sample: (r: T[], n: number) => T[]): T[] => {
  const out = sample(rows.filter((r) => !taken.has(r.text)), n);
  for (const r of out) taken.add(r.text);
  return out;
};
const byPoint = <T extends { id: string; point_id: string }>(rows: T[], n: number) => fairSample(rows, n);

const args = process.argv.slice(2);
const learners = args[0] === '--learners';
const part = learners ? 'learners' : 'pipeline';
const name = learners ? 'gold-sheet-learners' : 'gold-sheet';
let keys: Omit<GoldKey, 'sheet_id'>[] = [];

if (!learners) {
  assert(!already.some((g) => g.part === 'pipeline'), `${config.paths.gold} already has the pipeline part; it is drawn once`);
  const positives = readJsonl(p('data/positives.jsonl'));
  const off = new Set(config.assemble.disabled_rules);
  const corruptions = readJsonl(p('data/corruptions.jsonl')).filter((c) => !off.has(c.rule_id));
  const c3 = fs.readdirSync(p('data/claude/C3')).filter((f) => f.endsWith('.jsonl')).sort()
    .flatMap((f) => readJsonl(p(`data/claude/C3/${f}`)).map((r) => ({ ...r, id: `${f}:${r.text}`, point_id: f.replace('.jsonl', '') })));

  // Tatoeba pairs first, so their corruptions aren't also drawn as plain D4 rows.
  const pilot = new Set(pilotIds());
  const corruptionsOf = new Map<string, any[]>();
  for (const c of corruptions) (corruptionsOf.get(c.source_id) ?? corruptionsOf.set(c.source_id, []).get(c.source_id)!).push(c);
  const tPos = pick(positives.filter((r) => r.source === 'tatoeba' && !pilot.has(r.point_id) && corruptionsOf.has(r.id)), PER, byPoint);
  const tBad = tPos.map((r) => [...corruptionsOf.get(r.id)!].sort(byHash((c) => `gold:${c.id}`))[0]);
  for (const c of tBad) taken.add(c.text);
  const pairIds = new Set(tPos.map((r) => r.id));

  keys = [
    ...pick(positives.filter((r) => r.source === 'kaeru'), PER, byPoint)
      .map((r) => ({ kind: 'kaeru' as const, point_id: r.point_id, text: r.text, label: 'correct' as const, error_type: null, source_id: r.id })),
    ...pick(corruptions.filter((c) => !pairIds.has(c.source_id)), PER, byPoint)
      .map((c) => ({ kind: 'D4' as const, point_id: c.point_id, text: c.text, label: 'incorrect' as const, error_type: c.error_type, rule_id: c.rule_id, source_id: c.source_id })),
    ...pick(c3, PER, byPoint)
      .map((r) => ({ kind: 'C3' as const, point_id: r.point_id, text: r.text, label: r.label, error_type: r.error_type })),
    ...tPos.map((r) => ({ kind: 'tatoeba' as const, point_id: r.point_id, text: r.text, label: 'correct' as const, error_type: null, source_id: r.id })),
    ...tBad.map((c) => ({ kind: 'tatoeba-D4' as const, point_id: c.point_id, text: c.text, label: 'incorrect' as const, error_type: c.error_type, rule_id: c.rule_id, source_id: c.source_id })),
  ].map((k) => ({ ...k, part }));
} else {
  const files = args.slice(1);
  assert(files.length, 'usage: 07_gold_sheet.ts --learners <backup.json>…');
  const seen = new Set<string>();
  const rows: { id: string; point_id: string; text: string }[] = [];
  for (const f of files) {
    const backup = JSON.parse(fs.readFileSync(f, 'utf8'));
    const attempts: { grammar_id: string; sentence: string }[] = backup.sentence_attempts ?? [];
    if (!attempts.length) warn(`${f}: no sentence_attempts (backup older than v6, or none written)`);
    for (const a of attempts) {
      const text = normalizeSentence(a.sentence);
      if (!cards.has(a.grammar_id) || !text || seen.has(`${a.grammar_id}\n${text}`)) continue;
      seen.add(`${a.grammar_id}\n${text}`);
      rows.push({ id: `${f}:${a.grammar_id}:${text}`, point_id: a.grammar_id, text });
    }
  }
  const had = already.filter((g) => g.part === 'learners').length;
  keys = pick(rows, Math.max(0, LEARNERS - had), byPoint)
    .map((r) => ({ part, kind: 'learner' as const, point_id: r.point_id, text: r.text, label: null, error_type: null }));
  console.log(`${rows.length} learner sentences found, ${keys.length} new (${had} already in the gold set)`);
}

// Sheet ids are unique across both parts, and the sheet is shuffled so a row's kind can't be guessed from its place.
const ids = new Set(already.map((g) => g.sheet_id));
const rows: GoldKey[] = keys.map((k) => {
  let i = 0, id: string;
  // The g keeps Sheets from reading an id like 07354716 or 12e45678 as a number.
  do id = 'g' + hashKey(`gold:${part}:${k.point_id}:${k.text}:${i++}`).slice(0, 7); while (ids.has(id));
  ids.add(id);
  return { sheet_id: id, ...k };
}).sort((a, b) => (a.sheet_id < b.sheet_id ? -1 : 1));
if (!rows.length) {
  console.log('nothing new to add to the gold set');
  process.exit(0);
}

fs.mkdirSync(p('out'), { recursive: true });
let n = 1;
let base = `out/${name}`;
if (learners) while (fs.existsSync(p(`${base}.csv`))) base = `out/${name}-${++n}`; // each batch of learner sentences gets its own sheet
for (const f of [`${base}.csv`, `${base}-key.jsonl`]) assert(!fs.existsSync(p(f)), `${f} exists; move it first so a graded sheet is never overwritten`);
const csv = [[...SHEET_COLUMNS],
  ...rows.map((r) => { const c = cards.get(r.point_id)!; return [r.sheet_id, c.title, c.meaning, r.text, '', '', '', '']; })];
fs.writeFileSync(p(`${base}.csv`), toCsv(csv));
fs.writeFileSync(p(`${base}-key.jsonl`), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
fs.appendFileSync(goldFile, rows.map((r) => JSON.stringify({ sheet_id: r.sheet_id, part, point_id: r.point_id, text: r.text, ...(r.source_id ? { group: groupKey({ id: r.source_id }) } : {}) })).join('\n') + '\n');

const by = (k: string) => rows.filter((r) => r.kind === k).length;
console.log(`${base}.csv: ${rows.length} rows (${['kaeru', 'D4', 'C3', 'tatoeba', 'tatoeba-D4', 'learner'].map((k) => `${k} ${by(k)}`).filter((s) => !s.endsWith(' 0')).join(', ')}); ` +
  `${config.paths.gold} now has ${ids.size}. Rerun split before training.`);
