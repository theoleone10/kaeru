// D5: merge positives, kana copies, corruptions, junk negatives and C3/C5/C6 outputs; dedupe; pair each corruption with its parent; balance by type and length -> data/dataset.jsonl + reports/dataset-<date>.md
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config, p, readJsonl, readOptional, writeJsonl, warn, dedupe, fairSample, hashKey, levelOf } from '../src/lib';
import { normalizeSentence } from '../../../src/sentence/precheck';

interface Row { id: string; text: string; point_id: string; level: string; label: 'correct' | 'incorrect'; error_type: string | null; source: string; source_id: string }
interface JunkInput { id: string; text: string; point_id: string; error_type?: string; source?: string; source_id: string; junk_type?: string }
const row = (r: { id: string; text: string; point_id: string; source: string; source_id: string }, label: Row['label'], error_type: string | null): Row =>
  ({ id: r.id, text: r.text, point_id: r.point_id, level: levelOf(r.point_id), label, error_type, source: r.source, source_id: r.source_id });

const dataDir = p(config.paths.data);
const positives = readJsonl(path.join(dataDir, 'positives.jsonl'));
const kana = readOptional(path.join(dataDir, 'kana.jsonl'), 'kana copies (03_kana.py output)');
const corr = readOptional(path.join(dataDir, 'corruptions.jsonl'), 'corruptions (04_corrupt.py output)');
const junk = readOptional<JunkInput>(path.join(dataDir, 'junk.jsonl'), 'junk negatives (04b_junk.py output)');
const srcOf = new Map(positives.map((x) => [x.id, x.source]));

const c3: Row[] = [];
const c3Dir = p(config.paths.claude + '/C3');
const c3Files = fs.existsSync(c3Dir) ? fs.readdirSync(c3Dir).filter((f) => f.endsWith('.jsonl')) : [];
if (!c3Files.length) warn('no C3 outputs (data/claude/C3/*.jsonl) yet; continuing without them');
for (const f of c3Files) {
  const pid = path.basename(f, '.jsonl');
  for (const r of readJsonl(path.join(c3Dir, f))) {
    const id = `c3-${pid}-${crypto.createHash('sha1').update(r.text).digest('hex').slice(0, 8)}`;
    c3.push(row({ id, text: r.text, point_id: pid, source: 'claude', source_id: id }, r.label, r.label === 'correct' ? null : r.error_type));
  }
}

const c5: Row[] = [];
// C5 rows Claude wrote carry model: "claude"; older rows (no model field) are Gemini's. Only the report tells them apart.
const claudeC5 = new Set<string>();
const c5Dir = p(config.paths.claude + '/C5');
const c5Files = fs.existsSync(c5Dir) ? fs.readdirSync(c5Dir).filter((f) => f.endsWith('.jsonl')) : [];
if (!c5Files.length) warn('no C5 outputs (data/claude/C5/*.jsonl) yet; continuing without them');
for (const f of c5Files) {
  const pid = path.basename(f, '.jsonl');
  for (const r of readJsonl(path.join(c5Dir, f))) {
    if (r.label !== 'incorrect' || !r.error_type) continue;
    const id = `c5:${pid}:${crypto.createHash('sha1').update(r.text).digest('hex').slice(0, 8)}`;
    if (r.model === 'claude') claudeC5.add(id);
    c5.push(row({ id, text: r.text, point_id: pid, source: 'claude', source_id: id }, 'incorrect', r.error_type));
  }
}

// C6 (r5): learner-style correct answers Claude wrote, short and plain. Always kept, like Kaeru's own examples.
const c6: Row[] = [];
const c6Dir = p(config.paths.claude + '/C6');
const c6Files = fs.existsSync(c6Dir) ? fs.readdirSync(c6Dir).filter((f) => f.endsWith('.jsonl')) : [];
if (!c6Files.length) warn('no C6 outputs (data/claude/C6/*.jsonl) yet; continuing without them');
for (const f of c6Files) {
  const pid = path.basename(f, '.jsonl');
  for (const r of readJsonl(path.join(c6Dir, f))) {
    if (r.label !== 'correct') continue;
    const id = `c6:${pid}:${crypto.createHash('sha1').update(r.text).digest('hex').slice(0, 8)}`;
    c6.push(row({ id, text: normalizeSentence(r.text), point_id: pid, source: 'claude', source_id: id }, 'correct', null));
  }
}

const off = new Set(config.assemble.disabled_rules);
const orphan = corr.filter((c) => !srcOf.has(c.source_id)).length;
if (orphan) warn(`${orphan} corruptions point at a source_id that is not in positives.jsonl`);
const orphanJunk = junk.filter((j) => !srcOf.has(j.source_id)).length;
if (orphanJunk) warn(`${orphanJunk} junk rows point at a source_id that is not in positives.jsonl`);
const allRows = [
  ...positives.map((x) => row({ ...x, source_id: x.id }, 'correct', null)),
  ...kana.map((x) => row(x, 'correct', null)),
  ...c3,
  ...c5,
  ...c6,
  ...corr.filter((c) => !off.has(c.rule_id)).map((c) => row({ ...c, source: srcOf.get(c.source_id) ?? 'unknown' }, 'incorrect', c.error_type)),
  // row() drops junk_type just as it drops op/rule_id from corruptions, keeping the dataset Row schema uniform.
  ...junk.map((j) => row({ id: j.id, text: j.text, point_id: j.point_id, source: 'junk', source_id: j.source_id }, 'incorrect', j.error_type ?? 'ungrammatical')),
];

const normEval = (s: string) => normalizeSentence(s).replace(/[、。！？]/g, '');
const learnerEvalDir = p('eval/learner');
const learnerEvalFiles = fs.existsSync(learnerEvalDir) ? fs.readdirSync(learnerEvalDir).filter((f) => f.endsWith('.jsonl')) : [];
const heldOutEval = new Set<string>();
for (const f of learnerEvalFiles) {
  for (const r of readJsonl<{ text?: string }>(path.join(learnerEvalDir, f))) {
    if (typeof r.text === 'string') heldOutEval.add(normEval(r.text));
  }
}
const all = allRows.filter((r) => !heldOutEval.has(normEval(r.text)));
console.error(`held-out learner eval: dropped ${allRows.length - all.length} candidate rows`);

// Reviewed rows (data/claude/reviewed.jsonl, an AI grader's second look at 1,500 rows): their grade replaces the
// pipeline's label. A sentence graded missing_target doesn't use its point, so it leaves the dataset with its kana
// copy and corruptions.
const reviewed = new Map(readOptional(p(config.paths.claude + '/reviewed.jsonl'), 'reviewed rows').map((r) => [`${r.point_id}\t${r.text}`, r]));
const dropSources = new Set(all.filter((r) => reviewed.get(`${r.point_id}\t${r.text}`)?.error_type === 'missing_target').map((r) => r.source_id));
let relabelled = 0;
const kept = all.flatMap((r) => {
  if (dropSources.has(r.source_id)) return [];
  const rv = reviewed.get(`${r.point_id}\t${r.text}`);
  if (!rv || (rv.label === r.label && rv.error_type === r.error_type)) return [r];
  relabelled++;
  return [{ ...r, label: rv.label, error_type: rv.label === 'correct' ? null : rv.error_type }];
});
const wrongIn = kept.filter((r) => r.label === 'incorrect');
const correctIn = kept.filter((r) => r.label === 'correct');

const { jaccard: J, ngram: N } = config.assemble;
const correct = dedupe(correctIn, J, N);
const correctTexts = new Set(correct.kept.map((r) => `${r.point_id}\t${r.text}`));
// A "wrong" sentence that is word for word a correct one in the same point is a labelling conflict: keep the correct one.
const conflicts = wrongIn.filter((r) => correctTexts.has(`${r.point_id}\t${r.text}`));
// Near-duplicates are only removed within a label: a correct sentence and its one-character corruption are the useful pair.
const wrong = dedupe(wrongIn.filter((r) => !correctTexts.has(`${r.point_id}\t${r.text}`)), J, N);

// Balance (r5).
// - Pairing: a corruption or junk row (source_id = a positive's id) is kept only with its correct parent, which then
//   always stays, in the same split group. 81% of r4's corruptions had no correct parent in train.
// - Always kept as correct: reviewed rows, every Kaeru example, every C3 fill sentence (written for points with few
//   positives) and C6 learner-style answer, and those parents.
// - No error type over max_error_type_share of the total; the rest of the correct rows fill to about correct_share.
// - Length: in each length bucket correct rows make up at least min_bucket_correct_share (short rows were mostly wrong).
const A = config.assemble;
const posIds = new Set(positives.map((x) => x.id));
const correctById = new Map(correct.kept.map((r) => [r.id, r]));
const hasParent = (r: Row) => posIds.has(r.source_id);
const orphaned = A.pair_parents ? wrong.kept.filter((r) => hasParent(r) && !correctById.has(r.source_id)) : [];
const orphanIds = new Set(orphaned.map((r) => r.id));
const wrongPool = wrong.kept.filter((r) => !orphanIds.has(r.id));
const types = new Map<string, Row[]>();
for (const r of wrongPool) (types.get(r.error_type!) ?? types.set(r.error_type!, []).get(r.error_type!)!).push(r);
if (!wrongPool.length) warn('no wrong rows; keeping every correct row, the correct/wrong mix does not apply');
// Reviewed rows are always kept: they come first in every cut.
const isReviewed = (r: Row) => reviewed.has(`${r.point_id}\t${r.text}`);
const order = (a: Row, b: Row) => Number(isReviewed(b)) - Number(isReviewed(a)) || (hashKey(`assemble:${a.id}`) < hashKey(`assemble:${b.id}`) ? -1 : 1);
for (const v of types.values()) v.sort(order);
const alwaysCorrect = correct.kept.filter((r) => isReviewed(r) || r.source === 'kaeru' || r.id.startsWith('c3-') || r.id.startsWith('c6:'));
const alwaysIds = new Set(alwaysCorrect.map((r) => r.id));
let total = correct.kept.length + wrongPool.length;
let keepWrong: Row[] = [];
let mustCorrect: Row[] = [];
let cKept = 0;
for (let i = 0; i < 50; i++) {
  const cap = Math.floor(A.max_error_type_share * total);
  keepWrong = [...types.values()].flatMap((v) => v.slice(0, cap));
  const parents = A.pair_parents ? new Set(keepWrong.filter(hasParent).map((r) => r.source_id)) : new Set<string>();
  mustCorrect = [...alwaysCorrect, ...[...parents].filter((id) => !alwaysIds.has(id)).map((id) => correctById.get(id)!)];
  const target = keepWrong.length ? Math.round((keepWrong.length * A.correct_share) / (1 - A.correct_share)) : correct.kept.length;
  cKept = Math.max(mustCorrect.length, Math.min(correct.kept.length, target));
  if (keepWrong.length + cKept === total) break;
  total = keepWrong.length + cKept;
}
const mustIds = new Set(mustCorrect.map((r) => r.id));
const spare = correct.kept.filter((r) => !mustIds.has(r.id));
const bucketOf = (r: Row) => { const n = [...r.text].length; const i = A.length_buckets.findIndex((b) => n < b); return i < 0 ? A.length_buckets.length : i; };
const pad2 = (n: number) => String(n).padStart(2, '0');
const bucketName = (i: number) => (i < A.length_buckets.length ? `${pad2(i === 0 ? 0 : A.length_buckets[i - 1])}-${pad2(A.length_buckets[i] - 1)}` : `${pad2(A.length_buckets[i - 1])}+`);
let keepCorrect = [...mustCorrect, ...fairSample(spare, Math.max(0, cKept - mustCorrect.length))];
// Length balance: first add unused correct rows of that length, then, if there are not enough, drop wrong rows of that length.
const lengthAdded: number[] = [], lengthDropped: number[] = [];
for (let b = 0; b <= A.length_buckets.length; b++) {
  const inB = (r: Row) => bucketOf(r) === b;
  const c = keepCorrect.filter(inB).length, w = keepWrong.filter(inB).length;
  const need = Math.ceil((A.min_bucket_correct_share * w) / (1 - A.min_bucket_correct_share)) - c;
  const used = new Set(keepCorrect.map((r) => r.id));
  const extra = need > 0 ? fairSample(spare.filter((r) => inB(r) && !used.has(r.id)), need) : [];
  keepCorrect = [...keepCorrect, ...extra];
  lengthAdded[b] = extra.length;
  const still = need - extra.length;
  // Wrong rows to drop: highest hash first, never a reviewed one; the share is then met with the correct rows there are.
  const maxW = Math.floor(((c + extra.length) * (1 - A.min_bucket_correct_share)) / A.min_bucket_correct_share);
  const drop = still > 0 ? keepWrong.filter((r) => inB(r) && !isReviewed(r)).sort(order).reverse().slice(0, Math.max(0, w - maxW)) : [];
  const dropIds = new Set(drop.map((r) => r.id));
  keepWrong = keepWrong.filter((r) => !dropIds.has(r.id));
  lengthDropped[b] = drop.length;
}
const dataset = [...keepCorrect, ...keepWrong].sort((a, b) => (a.id < b.id ? -1 : 1));
writeJsonl(path.join(dataDir, 'dataset.jsonl'), dataset);

const tally = (key: (r: Row) => string) => {
  const m = new Map<string, [number, number]>();
  for (const r of dataset) { const e = m.get(key(r)) ?? m.set(key(r), [0, 0]).get(key(r))!; e[r.label === 'correct' ? 0 : 1]++; }
  return [...m].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, [c, w]]) => `| ${k} | ${c} | ${w} | ${c + w} |`).join('\n');
};
const head = (h: string) => `| ${h} | correct | wrong | total |\n|---|---|---|---|`;
const date = new Date().toISOString().slice(0, 10);
const junkTypeOf = new Map<string, string>(junk.map((j): [string, string] => [j.id, j.junk_type ?? 'unknown']));
const junkKept = dataset.filter((r) => r.source === 'junk');
const junkShare = keepWrong.length ? `${((junkKept.length / keepWrong.length) * 100).toFixed(1)}%` : '0.0%';
const junkTypeCounts = new Map<string, number>();
for (const r of junkKept) {
  const jt = junkTypeOf.get(r.id) ?? 'unknown';
  junkTypeCounts.set(jt, (junkTypeCounts.get(jt) ?? 0) + 1);
}
const junkTypeSection = junkKept.length
  ? `\n| junk type | count |\n|---|---|\n${[...junkTypeCounts].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `| ${k} | ${v} |`).join('\n')}\n`
  : '';
const report = `# Dataset ${date}

Rows ${dataset.length} (correct ${keepCorrect.length}, wrong ${keepWrong.length}).
Reviewed rows: ${reviewed.size}; relabelled ${relabelled}; dropped ${all.length - kept.length} for not using their point (with their kana copies and corruptions).
Dropped as duplicates: correct ${correct.dropped}, wrong ${wrong.dropped}. Label conflicts (wrong text equals a correct one): ${conflicts.length}.
Downsampled for the mix: correct ${correct.kept.length - keepCorrect.length}, wrong ${wrongPool.length - keepWrong.length}.
Wrong rows dropped because their correct parent was not available (duplicate or not in positives): ${orphaned.length}.
Paired: ${keepWrong.filter(hasParent).length} wrong rows with their parent; always-kept correct rows ${mustCorrect.length} (Kaeru ${keepCorrect.filter((r) => r.source === 'kaeru' && !r.id.includes('~')).length}, C3 ${keepCorrect.filter((r) => r.id.startsWith('c3-')).length}, C6 ${keepCorrect.filter((r) => r.id.startsWith('c6:')).length}).
Correct share ${((keepCorrect.length / (keepCorrect.length + keepWrong.length)) * 100).toFixed(1)}% (target ${A.correct_share * 100}%; the pairing can push it higher).
Length balance (min correct share ${A.min_bucket_correct_share} per bucket): ${A.length_buckets.map((_, i) => i).concat([A.length_buckets.length]).map((b) => `${bucketName(b)} +${lengthAdded[b]} correct / -${lengthDropped[b]} wrong`).join('; ')}.
Junk rows: ${junkKept.length} kept of ${junk.length} input (${junkShare} of wrong).

${head('level')}\n${tally((r) => r.level)}

${head('length')}\n${tally((r) => bucketName(bucketOf(r)))}

${head('source')}\n${tally((r) => (r.id.startsWith('c5:') ? (claudeC5.has(r.id) ? 'claude-c5' : 'gemini-c5') : r.id.startsWith('c6:') ? 'claude-c6' : r.source))}

${head('error type')}\n${tally((r) => r.error_type ?? '-')}
${junkTypeSection}
${head('point')}\n${tally((r) => r.point_id)}
`;
fs.mkdirSync(p(config.paths.reports), { recursive: true });
fs.writeFileSync(p(`${config.paths.reports}/dataset-${date}.md`), report);
console.error(`dataset: ${dataset.length} rows, correct ${keepCorrect.length}, wrong ${keepWrong.length}, junk ${junkKept.length}; report reports/dataset-${date}.md`);
