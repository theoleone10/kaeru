// Makes the blind native-speaker sheet for the pilot (spec 7.6): 200 corruptions from the C4 sample + 200 C3 rows.
import fs from 'node:fs';
import assert from 'node:assert';
import { byHash, hashKey, p, readJsonl } from '../src/lib';

const dir = (d: string) => fs.readdirSync(p(d)).filter((f) => f.endsWith('.jsonl')).sort();
const cards = new Map(readJsonl(p('data/cards.jsonl')).map((c) => [c.point_id, c]));
// Corruptions come from the C4 sample so each one can be compared with Claude's answer.
const d4 = dir('data/c4_batches').flatMap((f) => readJsonl(p(`data/c4_batches/${f}`)))
  .map((r) => ({ kind: 'D4', key: r.id, ...r }));
const c3 = dir('data/claude/C3').flatMap((f) => readJsonl(p(`data/claude/C3/${f}`))
  .map((r) => ({ kind: 'C3', key: `${f}:${r.text}`, point_id: f.replace('.jsonl', ''), ...r })));
const pick = (rows: any[]) => [...rows].sort(byHash((r) => `sheet:${r.key}`)).slice(0, 200);
const rows = [...pick(d4), ...pick(c3)]
  .map((r) => ({ ...r, sheet_id: hashKey(r.key).slice(0, 8) })).sort((a, b) => (a.sheet_id < b.sheet_id ? -1 : 1));
assert.equal(rows.length, 400);
assert.equal(new Set(rows.map((r) => r.sheet_id)).size, 400);

const cell = (s: unknown) => `"${String(s).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
const csv = [['id', 'point', 'meaning', 'sentence', 'verdict', 'error_type', 'natural', 'comment'],
  ...rows.map((r) => { const c = cards.get(r.point_id)!; return [r.sheet_id, c.title, c.meaning, r.text, '', '', '', '']; })];
fs.mkdirSync(p('out'), { recursive: true });
for (const f of ['out/pilot-sheet.csv', 'out/pilot-sheet-key.jsonl'])
  assert(!fs.existsSync(p(f)), `${f} exists; move it first so a graded sheet is never overwritten`);
fs.writeFileSync(p('out/pilot-sheet.csv'), '﻿' + csv.map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n');
fs.writeFileSync(p('out/pilot-sheet-key.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
console.log(rows.length, 'rows; C3 correct:', rows.filter((r) => r.label === 'correct').length);
