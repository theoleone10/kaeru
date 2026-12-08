// For 04_corrupt.py: {point_id, text} per stdin line -> {text, spans} per stdout line. Uses the app's own
// normalizeSentence, target_forms and usesTarget, so Python never re-implements the target match.
// Spans are code-point offsets (Python string indexes); a match inside a longer match is left out.
import fs from 'node:fs';
import { normalizeSentence, pointConfig, usesTarget } from '../../../src/sentence/precheck';

const len = (s: string) => [...s].length;
const out = fs.readFileSync(0, 'utf8').split('\n').filter(Boolean).map((line) => {
  const row = JSON.parse(line) as { point_id: string; text: string };
  const text = normalizeSentence(row.text);
  const all: [number, number][] = [];
  for (const src of pointConfig(row.point_id)?.target_forms ?? []) {
    for (const m of text.matchAll(new RegExp(src, 'gu'))) all.push([m.index, m.index + m[0].length]);
  }
  if (all.length > 0 !== usesTarget(row.point_id, text)) throw new Error(`spans and usesTarget disagree: ${line}`);
  const kept = all.filter(([s, e], i) => !all.some(([a, b], j) => (a <= s && e <= b && (b - a > e - s || (b - a === e - s && j < i)))));
  return JSON.stringify({ text, spans: kept.map(([s, e]) => [len(text.slice(0, s)), len(text.slice(0, e))]) });
});
process.stdout.write(out.map((l) => l + '\n').join(''));
