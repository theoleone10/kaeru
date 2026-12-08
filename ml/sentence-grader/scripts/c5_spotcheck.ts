// C5 spot-check: deterministically sample C5 rows across points, judge in batches of 25 via gem flash -> reports/c5-spotcheck-<date>.md
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { config, p, readJsonl, readOptional, warn, fairSample, hashKey } from '../src/lib';

interface Card {
  point_id: string;
  level: string;
  title: string;
  meaning: string;
}

interface C5RawRow {
  text: string;
  label?: string;
  error_type?: string;
  register?: string;
  note?: string;
  source_text?: string;
}

interface SampleRow {
  id: string;
  point_id: string;
  text: string;
  error_type: string;
  register: string;
  note: string;
  source_text: string;
}

interface Judgment {
  id: string;
  label: 'correct' | 'incorrect';
  error_type_fits: boolean;
  note: string;
}

class QuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuotaError';
  }
}

const DEFAULT_N = 150;
const BATCH_SIZE = 25;
const TIMEOUT_MS = 11 * 60 * 1000;
const GEM_PATH = `${os.homedir().replace(/\\/g, '/')}/.claude/bin/gem`;

function argValue(flag: string): string | undefined {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === flag) return argv[i + 1];
    if (argv[i].startsWith(flag + '=')) return argv[i].slice(flag.length + 1);
  }
  return undefined;
}

const nRaw = argValue('--n');
const sampleN = nRaw !== undefined ? Number.parseInt(nRaw, 10) : DEFAULT_N;
if (!Number.isInteger(sampleN) || sampleN < 1) {
  console.error(`Invalid --n value: ${nRaw}`);
  process.exit(2);
}

const jobsRaw = argValue('--jobs');
const jobs = jobsRaw !== undefined ? Number.parseInt(jobsRaw, 10) : 3;
if (!Number.isInteger(jobs) || jobs < 1) {
  console.error(`Invalid --jobs value: ${jobsRaw}`);
  process.exit(2);
}

const c5Dir = path.join(p(config.paths.claude), 'C5');
if (!fs.existsSync(c5Dir)) {
  console.error(`C5 output directory not found: ${c5Dir}`);
  process.exit(2);
}

const cards = readOptional<Card>(p(`${config.paths.data}/cards.jsonl`), 'data/cards.jsonl');
const cardByPoint = new Map<string, Card>(cards.map((c) => [c.point_id, c]));

const c5Files = fs.readdirSync(c5Dir).filter((f) => f.endsWith('.jsonl')).sort();
const allRows: SampleRow[] = [];
for (const file of c5Files) {
  const pointId = path.basename(file, '.jsonl');
  const fullPath = path.join(c5Dir, file);
  const rawRows = readJsonl<C5RawRow>(fullPath);
  for (let i = 0; i < rawRows.length; i++) {
    const r = rawRows[i];
    if (!r || typeof r.text !== 'string') continue;
    allRows.push({
      id: `${pointId}#${i + 1}`,
      point_id: pointId,
      text: r.text,
      error_type: typeof r.error_type === 'string' ? r.error_type : 'unknown',
      register: typeof r.register === 'string' ? r.register : '',
      note: typeof r.note === 'string' ? r.note : '',
      source_text: typeof r.source_text === 'string' ? r.source_text : '',
    });
  }
}

if (!allRows.length) {
  console.error(`No C5 rows found in ${c5Dir}`);
  process.exit(2);
}

const sampled = fairSample(allRows, Math.min(sampleN, allRows.length)).sort((a, b) => {
  const ka = hashKey(`c5-spotcheck:${a.id}`);
  const kb = hashKey(`c5-spotcheck:${b.id}`);
  return ka < kb ? -1 : ka > kb ? 1 : 0;
});

const batches: SampleRow[][] = [];
for (let i = 0; i < sampled.length; i += BATCH_SIZE) {
  batches.push(sampled.slice(i, i + BATCH_SIZE));
}

function buildJudgePrompt(batch: SampleRow[]): string {
  const items = batch.map((r) => {
    const card = cardByPoint.get(r.point_id);
    return JSON.stringify({
      id: r.id,
      point_id: r.point_id,
      level: card?.level ?? '',
      title: card?.title ?? r.point_id,
      meaning: card?.meaning ?? '',
      text: r.text,
      claimed_error_type: r.error_type,
      author_note: r.note,
    });
  });

  return [
    'You are a strict native-level Japanese linguist and JLPT teacher auditing learner-error training sentences.',
    'Each item below is supposed to be a clearly WRONG Japanese sentence for the listed grammar point, tagged with a claimed_error_type.',
    '',
    'For EVERY item, judge independently as a native speaker:',
    '1. "label":',
    '   - "incorrect" if the sentence is genuinely wrong, ungrammatical, unnatural to a native ear, clashes register, uses a wrong particle, or misuses the target grammar point.',
    '   - "correct" if a native speaker would accept the sentence as natural, valid Japanese using the grammar point appropriately (even under an alternate reading or normal spoken usage).',
    '2. "error_type_fits":',
    '   - true ONLY when label is "incorrect" AND claimed_error_type accurately fits the primary error.',
    '   - false when label is "correct" OR another error_type describes the error better.',
    '   Definitions:',
    '   - meaning: grammatical and properly attached, but the grammar point does not fit the meaning/situation.',
    '   - lookalike: similar grammar point confused with this one (while target form still appears).',
    '   - particle: wrong or missing particle.',
    '   - register: politeness/formality clash.',
    '   - unnatural: grammatical, but no native speaker would phrase it that way.',
    '   - ungrammatical: other grammar/conjugation errors in the sentence.',
    '3. "note": concise English justification (at most 15 words).',
    '',
    'Output ONLY JSON lines (JSONL) — one JSON object per item, matching every input "id", with NO markdown fences and NO extra text:',
    '{"id": "...", "label": "correct|incorrect", "error_type_fits": true|false, "note": "<=15 English words"}',
    '',
    'Items:',
    ...items,
  ].join('\n');
}

function parseJudgments(stdout: string, allowedIds: Set<string>): Map<string, Judgment> {
  const out = new Map<string, Judgment>();
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('```')) continue;
    try {
      const parsed: unknown = JSON.parse(line);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;
      const obj = parsed as Record<string, unknown>;
      if (typeof obj.id !== 'string' || !allowedIds.has(obj.id) || out.has(obj.id)) continue;
      const rawLabel = obj.label ?? obj.verdict;
      if (rawLabel !== 'correct' && rawLabel !== 'incorrect') continue;
      const fits = rawLabel === 'incorrect' && obj.error_type_fits === true;
      const note =
        typeof obj.note === 'string'
          ? obj.note.trim()
          : typeof obj.reason === 'string'
            ? obj.reason.trim()
            : '';
      out.set(obj.id, { id: obj.id, label: rawLabel, error_type_fits: fits, note });
    } catch {
      // Ignore non-JSON lines and code fences.
    }
  }
  return out;
}

const activeChildren = new Set<ChildProcess>();
let quotaAborted = false;

function killAllActive(): void {
  for (const child of activeChildren) {
    try {
      child.kill('SIGTERM');
    } catch {
      // Ignore.
    }
  }
}

function callGeminiFlash(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (quotaAborted) {
      reject(new QuotaError('GEMINI_UNAVAILABLE'));
      return;
    }
    const child = spawn('bash', [GEM_PATH, 'flash', prompt], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    activeChildren.add(child);

    let stdout = '';
    let stderr = '';
    let settled = false;
    let killTimer: NodeJS.Timeout | undefined;

    const finish = (err: Error | null, out?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      activeChildren.delete(child);
      if (err) reject(err);
      else resolve(out ?? '');
    };

    const timeout = setTimeout(() => {
      try {
        child.kill('SIGTERM');
      } catch {
        // Ignore.
      }
      killTimer = setTimeout(() => {
        try {
          child.kill('SIGKILL');
        } catch {
          // Ignore.
        }
      }, 5000);
      killTimer.unref();
      finish(new Error(`gem flash timed out after ${Math.round(TIMEOUT_MS / 60000)} minutes`));
    }, TIMEOUT_MS);

    const checkQuota = () => {
      if (stdout.includes('GEMINI_UNAVAILABLE') || stderr.includes('GEMINI_UNAVAILABLE')) {
        quotaAborted = true;
        killAllActive();
        finish(new QuotaError('GEMINI_UNAVAILABLE detected (Gemini quota/capacity exhausted)'));
      }
    };

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
      checkQuota();
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
      checkQuota();
    });

    child.on('error', (err) => {
      if (killTimer) clearTimeout(killTimer);
      finish(err);
    });
    child.on('close', (code) => {
      if (killTimer) clearTimeout(killTimer);
      if (stdout.includes('GEMINI_UNAVAILABLE') || stderr.includes('GEMINI_UNAVAILABLE')) {
        quotaAborted = true;
        killAllActive();
        finish(new QuotaError('GEMINI_UNAVAILABLE detected (Gemini quota/capacity exhausted)'));
        return;
      }
      if (code !== 0) {
        const snippet = stderr.trim().split(/\r?\n/).slice(-3).join(' | ');
        finish(new Error(`gem flash exited with code ${code}${snippet ? `: ${snippet}` : ''}`));
        return;
      }
      finish(null, stdout);
    });
  });
}

function pct(num: number, den: number): string {
  return den ? `${((num / den) * 100).toFixed(1)}%` : '0.0%';
}

function mdCell(value: string): string {
  return value.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
}

async function main(): Promise<void> {
  const distinctPoints = new Set(sampled.map((r) => r.point_id)).size;
  console.error(
    `C5 spotcheck: sampled ${sampled.length} of ${allRows.length} rows across ${distinctPoints} points (${batches.length} batches of up to ${BATCH_SIZE}, jobs=${jobs})`
  );

  const judgments = new Map<string, Judgment>();
  let next = 0;

  async function worker(): Promise<void> {
    while (!quotaAborted) {
      const idx = next++;
      if (idx >= batches.length) return;
      const batch = batches[idx];
      const allowedIds = new Set(batch.map((r) => r.id));
      const prompt = buildJudgePrompt(batch);
      try {
        const stdout = await callGeminiFlash(prompt);
        const parsed = parseJudgments(stdout, allowedIds);
        for (const [id, j] of parsed) judgments.set(id, j);
        console.error(`batch ${idx + 1}/${batches.length}: ${parsed.size}/${batch.length} judged`);
        if (parsed.size < batch.length) {
          warn(`batch ${idx + 1} returned ${parsed.size}/${batch.length} parseable judgments`);
        }
      } catch (err) {
        if (err instanceof QuotaError || quotaAborted) return;
        const msg = err instanceof Error ? err.message : String(err);
        warn(`batch ${idx + 1}/${batches.length} failed: ${msg}`);
      }
    }
  }

  const workerCount = Math.min(jobs, Math.max(1, batches.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  if (quotaAborted) {
    console.error('STOPPED: GEMINI_UNAVAILABLE (Gemini quota/capacity exhausted).');
    process.exit(1);
  }

  const judgedPairs: { row: SampleRow; judge: Judgment }[] = [];
  for (const row of sampled) {
    const judge = judgments.get(row.id);
    if (judge) judgedPairs.push({ row, judge });
  }

  const totalJudged = judgedPairs.length;
  const unparsed = sampled.length - totalJudged;
  const wrongPairs = judgedPairs.filter((x) => x.judge.label === 'incorrect');
  const correctPairs = judgedPairs
    .filter((x) => x.judge.label === 'correct')
    .sort((a, b) => a.row.point_id.localeCompare(b.row.point_id) || a.row.id.localeCompare(b.row.id));
  const fitsCount = wrongPairs.filter((x) => x.judge.error_type_fits).length;
  const mismatchPairs = wrongPairs
    .filter((x) => !x.judge.error_type_fits)
    .sort((a, b) => a.row.error_type.localeCompare(b.row.error_type) || a.row.point_id.localeCompare(b.row.point_id));

  const byType = new Map<string, { judged: number; wrong: number; fits: number; correct: number }>();
  for (const { row, judge } of judgedPairs) {
    const stat = byType.get(row.error_type) ?? { judged: 0, wrong: 0, fits: 0, correct: 0 };
    stat.judged++;
    if (judge.label === 'incorrect') {
      stat.wrong++;
      if (judge.error_type_fits) stat.fits++;
    } else {
      stat.correct++;
    }
    byType.set(row.error_type, stat);
  }

  const typeRows = [...byType.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([et, s]) =>
        `| ${mdCell(et)} | ${s.judged} | ${s.wrong} | ${pct(s.wrong, s.judged)} | ${s.fits} | ${pct(s.fits, s.wrong)} | ${s.correct} |`
    )
    .join('\n');

  const correctSection = correctPairs.length
    ? [
        '| point_id | error_type | text | source_text | author note | judge note |',
        '|---|---|---|---|---|---|',
        ...correctPairs.map(
          ({ row, judge }) =>
            `| ${mdCell(row.point_id)} | ${mdCell(row.error_type)} | ${mdCell(row.text)} | ${mdCell(row.source_text)} | ${mdCell(row.note)} | ${mdCell(judge.note)} |`
        ),
      ].join('\n')
    : 'None.';

  const mismatchSection = mismatchPairs.length
    ? [
        '| point_id | claimed error_type | text | author note | judge note |',
        '|---|---|---|---|---|',
        ...mismatchPairs.map(
          ({ row, judge }) =>
            `| ${mdCell(row.point_id)} | ${mdCell(row.error_type)} | ${mdCell(row.text)} | ${mdCell(row.note)} | ${mdCell(judge.note)} |`
        ),
      ].join('\n')
    : 'None.';

  const date = new Date().toISOString().slice(0, 10);
  const report = `# C5 Spot-Check ${date}

- Sampled: ${sampled.length} of ${allRows.length} C5 rows across ${distinctPoints} points
- Judged: ${totalJudged} (unparsed/missing: ${unparsed})
- Actually wrong (\`incorrect\`): **${wrongPairs.length}/${totalJudged} (${pct(wrongPairs.length, totalJudged)})**
- Judged \`correct\` (false negatives): **${correctPairs.length}/${totalJudged} (${pct(correctPairs.length, totalJudged)})**
- \`error_type\` fits: **${fitsCount}/${wrongPairs.length} (${pct(fitsCount, wrongPairs.length)})** of judged wrong; **${fitsCount}/${totalJudged} (${pct(fitsCount, totalJudged)})** overall

## Per error_type

| error_type | judged | actually wrong | wrong share | type fits | type fits (of wrong) | judged correct |
|---|---|---|---|---|---|---|
${typeRows}

## Rows judged correct (${correctPairs.length})

${correctSection}

## Rows judged wrong with mismatched error_type (${mismatchPairs.length})

${mismatchSection}
`;

  const reportRel = `${config.paths.reports}/c5-spotcheck-${date}.md`;
  fs.mkdirSync(p(config.paths.reports), { recursive: true });
  fs.writeFileSync(p(reportRel), report);
  console.error(
    `spotcheck: ${wrongPairs.length}/${totalJudged} (${pct(wrongPairs.length, totalJudged)}) actually wrong, ${correctPairs.length} judged correct; report ${reportRel}`
  );
  if (totalJudged === 0) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
