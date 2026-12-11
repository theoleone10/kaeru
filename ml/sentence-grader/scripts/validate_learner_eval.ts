// Validates learner eval files in eval/learner/<point_id>.jsonl (read-only).
import fs from 'node:fs';
import path from 'node:path';
import { curriculum } from '../../../src/content/loader';
import { normalizeSentence, precheck } from '../../../src/sentence/precheck';
import { config, p, readJsonl, warn, levelOf } from '../src/lib';

const ERROR_TYPES = [
  'connection',
  'meaning',
  'register',
  'particle',
  'lookalike',
  'ungrammatical',
  'unnatural',
] as const;

const ALLOWED_FIELDS = new Set(['id', 'point_id', 'prompt', 'text', 'label', 'error_type', 'note']);
const CURRICULUM_IDS = new Set(curriculum.map((x) => x.id));
const PROMPTS = [0, 1, 2] as const;

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function heldOutKey(text: string): string {
  return normalizeSentence(text).replace(/[、。！？]/g, '');
}

function levenshtein(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

export function checkRow(
  obj: any,
  pointId: string,
  seenIds?: Set<string>,
  heldOut?: Set<string>,
): string[] {
  const problems: string[] = [];
  const rowId = obj && typeof obj === 'object' && !Array.isArray(obj) && typeof obj.id === 'string' && obj.id
    ? obj.id
    : '<no-id>';
  const fail = (msg: string) => problems.push(`${rowId}: ${msg}`);

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    fail('not a JSON object');
    return problems;
  }

  const extra = Object.keys(obj).filter((k) => !ALLOWED_FIELDS.has(k));
  if (extra.length) fail(`extra fields: ${extra.join(', ')}`);

  const labelOk = obj.label === 'correct' || obj.label === 'incorrect';
  if (!labelOk) {
    fail(`label must be correct or incorrect, got ${JSON.stringify(obj.label)}`);
  } else if (obj.label === 'correct') {
    if (obj.error_type !== null) fail('error_type must be null for correct');
    if (obj.note !== undefined && obj.note !== null) fail('note must be absent or null for correct');
  } else {
    if (!ERROR_TYPES.includes(obj.error_type)) {
      fail(`error_type must be one of ${ERROR_TYPES.join('|')}, got ${JSON.stringify(obj.error_type)}`);
    }
    if (typeof obj.note !== 'string' || !obj.note.trim() || wordCount(obj.note) > 20) {
      fail('note must be a non-empty string of at most 20 words for incorrect');
    }
  }

  const promptOk = obj.prompt === 0 || obj.prompt === 1 || obj.prompt === 2;
  if (!promptOk) fail(`prompt must be 0, 1, or 2, got ${JSON.stringify(obj.prompt)}`);

  if (obj.point_id !== pointId) {
    fail(`point_id must be ${pointId}, got ${JSON.stringify(obj.point_id)}`);
  }
  if (typeof obj.point_id !== 'string' || !CURRICULUM_IDS.has(obj.point_id)) {
    fail(`unknown curriculum point_id: ${JSON.stringify(obj.point_id)}`);
  }

  if (typeof obj.id !== 'string' || !obj.id) {
    fail('id must be a non-empty string');
  } else {
    if (promptOk && labelOk) {
      const expectedId = `L-${pointId}-${obj.prompt}-${obj.label === 'correct' ? 'ok' : 'bad'}`;
      if (obj.id !== expectedId) fail(`id must be ${expectedId}, got ${obj.id}`);
    }
    if (seenIds) {
      if (seenIds.has(obj.id)) fail(`duplicate id ${obj.id}`);
      else seenIds.add(obj.id);
    }
  }

  if (typeof obj.text !== 'string') {
    fail('text must be a string');
  } else {
    const pid = typeof obj.point_id === 'string' && CURRICULUM_IDS.has(obj.point_id) ? obj.point_id : pointId;
    const pc = precheck(pid, obj.text);
    if (pc) fail(`precheck: ${pc}`);

    const norm = normalizeSentence(obj.text);
    const normLen = [...norm.replace(/\s+/g, '')].length;
    const lv = levelOf(pid);
    const maxLen = lv === 'N2' || lv === 'N1' ? 40 : 30;
    if (normLen > maxLen) fail(`normalized length ${normLen} exceeds ${maxLen} for ${lv}`);

    if (heldOut && heldOut.has(heldOutKey(obj.text))) {
      fail('text found in held-out set');
    }
  }

  return problems;
}

export function checkFile(rows: any[], pointId: string, heldOut?: Set<string>): string[] {
  const problems: string[] = [];
  const seenIds = new Set<string>();

  for (const row of rows) {
    problems.push(...checkRow(row, pointId, seenIds, heldOut));
  }

  if (rows.length !== 6) {
    problems.push(`${pointId}: expected 6 rows, got ${rows.length}`);
  }

  const bySlot = new Map<string, any[]>();
  const seenTexts = new Map<string, string>();
  for (const r of rows) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    if ((r.prompt === 0 || r.prompt === 1 || r.prompt === 2) && (r.label === 'correct' || r.label === 'incorrect')) {
      const key = `${r.prompt}:${r.label}`;
      const list = bySlot.get(key) ?? [];
      list.push(r);
      bySlot.set(key, list);
    }
    if (typeof r.text === 'string') {
      const norm = normalizeSentence(r.text);
      const rid = typeof r.id === 'string' && r.id ? r.id : '<no-id>';
      const prev = seenTexts.get(norm);
      if (prev !== undefined) problems.push(`${rid}: duplicate text (same as ${prev})`);
      else seenTexts.set(norm, rid);
    }
  }

  for (const prompt of PROMPTS) {
    for (const label of ['correct', 'incorrect'] as const) {
      const expectedId = `L-${pointId}-${prompt}-${label === 'correct' ? 'ok' : 'bad'}`;
      const list = bySlot.get(`${prompt}:${label}`) ?? [];
      if (list.length === 0) {
        problems.push(`${expectedId}: missing ${label} twin for prompt ${prompt}`);
      } else if (list.length > 1) {
        problems.push(`${expectedId}: expected 1 ${label} row for prompt ${prompt}, got ${list.length}`);
      }
    }

    const c = bySlot.get(`${prompt}:correct`)?.[0];
    const i = bySlot.get(`${prompt}:incorrect`)?.[0];
    if (c && i && typeof c.text === 'string' && typeof i.text === 'string') {
      const cNorm = normalizeSentence(c.text);
      const iNorm = normalizeSentence(i.text);
      const badId = typeof i.id === 'string' && i.id ? i.id : `L-${pointId}-${prompt}-bad`;
      if (cNorm === iNorm) {
        problems.push(`${badId}: incorrect twin text matches correct twin`);
      } else {
        const cChars = [...cNorm];
        const iChars = [...iNorm];
        const dist = levenshtein(cChars, iChars);
        const maxDist = Math.max(4, Math.ceil(0.35 * cChars.length));
        if (dist > maxDist) {
          problems.push(`${badId}: twin edit distance ${dist} exceeds max ${maxDist}`);
        }
      }
    }
  }

  return problems;
}

function loadHeldOut(): Set<string> {
  const heldOut = new Set<string>();
  for (const name of ['positives.jsonl', 'train.jsonl', 'val.jsonl']) {
    const file = p(`${config.paths.data}/${name}`);
    if (!fs.existsSync(file)) {
      warn(`${config.paths.data}/${name} missing; skipping`);
      continue;
    }
    for (const row of readJsonl(file)) {
      if (row && typeof row.text === 'string') heldOut.add(heldOutKey(row.text));
    }
  }
  return heldOut;
}

function main(): void {
  const onlyIdx = process.argv.indexOf('--only');
  const onlySet = onlyIdx >= 0
    ? new Set((process.argv[onlyIdx + 1] ?? '').split(',').map((s) => s.trim()).filter(Boolean))
    : null;

  const heldOut = loadHeldOut();
  const evalDir = p('eval/learner');
  const existingFiles = fs.existsSync(evalDir)
    ? fs.readdirSync(evalDir).filter((f) => f.endsWith('.jsonl')).sort()
    : [];
  const existingIds = new Set(existingFiles.map((f) => path.basename(f, '.jsonl')));

  const pointIds = onlySet
    ? [...onlySet].sort()
    : existingFiles.map((f) => path.basename(f, '.jsonl'));

  if (!pointIds.length) warn('no eval files in eval/learner');

  let filesOk = 0;
  let filesBad = 0;
  let totalRows = 0;
  const errorCounts: Record<string, number> = Object.fromEntries(ERROR_TYPES.map((t) => [t, 0]));

  for (const pid of pointIds) {
    if (!existingIds.has(pid)) {
      filesBad++;
      console.log(`PROBLEMS ${pid}`);
      console.log(`  ${pid}: file not found (${path.join('eval/learner', `${pid}.jsonl`)})`);
      continue;
    }

    const file = path.join(evalDir, `${pid}.jsonl`);
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    const rows: any[] = [];
    const parseProblems: string[] = [];
    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx].trim();
      if (!line) continue;
      try {
        rows.push(JSON.parse(line));
      } catch {
        parseProblems.push(`line ${idx + 1}: invalid JSON`);
      }
    }

    totalRows += rows.length;
    for (const r of rows) {
      if (r && typeof r === 'object' && typeof r.error_type === 'string') {
        errorCounts[r.error_type] = (errorCounts[r.error_type] ?? 0) + 1;
      }
    }

    const problems = [...parseProblems, ...checkFile(rows, pid, heldOut)];
    if (problems.length === 0) {
      filesOk++;
      console.log(`OK ${pid}`);
    } else {
      filesBad++;
      console.log(`PROBLEMS ${pid}`);
      for (const msg of problems) console.log(`  ${msg}`);
    }
  }

  const countsStr = Object.entries(errorCounts).map(([k, v]) => `${k}=${v}`).join(' ');
  console.log(`Summary: ${filesOk} OK, ${filesBad} with problems, ${totalRows} rows; error_types: ${countsStr}`);
  if (filesBad > 0) process.exitCode = 1;
}

if (require.main === module) main();
