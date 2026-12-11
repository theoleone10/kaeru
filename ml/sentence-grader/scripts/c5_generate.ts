// C5 generator: build learner-style wrong sentences from unused Tatoeba positives -> data/claude/C5/<point_id>.jsonl
// Default: one Gemini call per point. --emit-prompts writes each point's filled prompt to queue/C5/<point_id>.md instead,
// for Claude agents to answer (prompts/C5-agent-brief.md); they write the .jsonl files themselves.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { config, p, readJsonl, readOptional, writeJsonl, warn, hashKey, groupKey } from '../src/lib';

interface Card {
  point_id: string;
  level: string;
  title: string;
  meaning: string;
  structure?: string[];
  formality?: string | null;
  target_forms: string[];
  nuances: string[];
  common_mistakes: string[];
  comparisons: { id: string; title: string | null; note: string }[];
}

interface Positive {
  id: string;
  text: string;
  point_id: string;
  source: string;
}

interface DatasetRow {
  id: string;
  text: string;
  point_id: string;
  source_id?: string;
}

class QuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuotaError';
  }
}

const MAX_SOURCES = 6;
const TIMEOUT_MS = 11 * 60 * 1000;
const TATOEBA_ID_RE = /^t\d+(?:#|$)/;
const GEM_PATH = `${os.homedir().replace(/\\/g, '/')}/.claude/bin/gem`;

function argValue(flag: string): string | undefined {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === flag) return argv[i + 1];
    if (argv[i].startsWith(flag + '=')) return argv[i].slice(flag.length + 1);
  }
  return undefined;
}

const force = process.argv.includes('--force');
const emitPrompts = process.argv.includes('--emit-prompts');
const onlyRaw = argValue('--only');
const only = onlyRaw ? new Set(onlyRaw.split(',').map((s) => s.trim()).filter(Boolean)) : null;
const jobsRaw = argValue('--jobs');
const jobs = jobsRaw !== undefined ? Number.parseInt(jobsRaw, 10) : 3;
if (!Number.isInteger(jobs) || jobs < 1) {
  console.error(`Invalid --jobs value: ${jobsRaw}`);
  process.exit(2);
}

const templatePath = p('prompts/C5-learner-errors.md');
const cardsPath = p(`${config.paths.data}/cards.jsonl`);
const positivesPath = p(`${config.paths.data}/positives.jsonl`);
const datasetPath = p(`${config.paths.data}/dataset.jsonl`);
const outDir = path.join(p(config.paths.claude), 'C5');

for (const req of [templatePath, cardsPath, positivesPath]) {
  if (!fs.existsSync(req)) {
    console.error(`Required file not found: ${req}`);
    process.exit(2);
  }
}

const template = fs.readFileSync(templatePath, 'utf8');
const cards = readJsonl<Card>(cardsPath);
const positives = readJsonl<Positive>(positivesPath);
const dataset = readOptional<DatasetRow>(datasetPath, 'data/dataset.jsonl');

const usedIds = new Set<string>();
const usedTexts = new Set<string>();
const usedTatoebaGroups = new Set<string>();
for (const r of dataset) {
  usedIds.add(r.id);
  if (r.source_id) usedIds.add(r.source_id);
  usedTexts.add(r.text);
  const gk = groupKey(r);
  if (TATOEBA_ID_RE.test(gk)) usedTatoebaGroups.add(gk);
}

const positivesByPoint = new Map<string, Positive[]>();
for (const pos of positives) {
  if (pos.source !== 'tatoeba') continue;
  if (usedIds.has(pos.id) || usedTexts.has(pos.text) || usedTatoebaGroups.has(groupKey(pos))) continue;
  const list = positivesByPoint.get(pos.point_id);
  if (list) list.push(pos);
  else positivesByPoint.set(pos.point_id, [pos]);
}

// Rare (mostly N1) points have no unused Tatoeba left: top them up with correct sentences already in the
// training split (never val, so the wrong versions can't sit next to their own source in validation).
const trainCorrect = new Map<string, Positive[]>();
for (const r of readOptional<DatasetRow & { label?: string }>(p(`${config.paths.data}/train.jsonl`), 'data/train.jsonl')) {
  if (r.label !== 'correct') continue;
  const list = trainCorrect.get(r.point_id) ?? trainCorrect.set(r.point_id, []).get(r.point_id)!;
  list.push({ id: r.id, text: r.text, point_id: r.point_id, source: 'train' } as Positive);
}

function pickSources(pointId: string): Positive[] {
  const unused = positivesByPoint.get(pointId) ?? [];
  const pool = unused.length >= MAX_SOURCES ? unused : [...unused, ...(trainCorrect.get(pointId) ?? [])];
  if (!pool.length) return [];
  const sorted = [...pool].sort((a, b) => {
    const ka = hashKey(`c5:${a.id}`);
    const kb = hashKey(`c5:${b.id}`);
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
  const picked: Positive[] = [];
  const seenText = new Set<string>();
  for (const pos of sorted) {
    if (seenText.has(pos.text)) continue;
    seenText.add(pos.text);
    picked.push(pos);
    if (picked.length >= MAX_SOURCES) break;
  }
  return picked;
}

function formatList(items: string[] | undefined): string {
  if (!items || !items.length) return '- (none)';
  return items.map((x) => `- ${x}`).join('\n');
}

function formatCard(card: Card): string {
  const comps = card.comparisons?.length
    ? card.comparisons.map((c) => `- ${c.title ?? c.id} (${c.id}): ${c.note}`).join('\n')
    : '- (none)';
  const lines = [
    `- point_id: ${card.point_id}`,
    `- level: ${card.level}`,
    `- title: ${card.title}`,
    `- meaning: ${card.meaning}`,
  ];
  if (card.formality) lines.push(`- formality: ${card.formality}`);
  if (card.structure?.length) lines.push(`- structure: ${card.structure.join(' / ')}`);
  lines.push(`- target_forms (regexes): ${JSON.stringify(card.target_forms)}`);
  lines.push(`### Nuances\n${formatList(card.nuances)}`);
  lines.push(`### Common mistakes\n${formatList(card.common_mistakes)}`);
  lines.push(`### Comparisons\n${comps}`);
  return lines.join('\n');
}

function buildPrompt(card: Card, sources: Positive[]): string {
  const cardText = formatCard(card);
  const sentText = sources.map((s, i) => `${i + 1}. ${s.text}`).join('\n');
  return template
    .replace('{{CARD}}', () => cardText)
    .replace('{{SENTENCES}}', () => sentText);
}

function parseJsonLines(stdout: string): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('```')) continue;
    try {
      const parsed: unknown = JSON.parse(line);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const obj = parsed as Record<string, unknown>;
        if (typeof obj.text === 'string') rows.push(obj);
      }
    } catch {
      // Ignore non-JSON lines (commentary, fences, status lines).
    }
  }
  return rows;
}

const activeChildren = new Set<ChildProcess>();
let quotaAborted = false;

function killAllActive(): void {
  for (const child of activeChildren) {
    try {
      child.kill('SIGTERM');
    } catch {
      // Ignore kill errors on already-exited processes.
    }
  }
}

function callGeminiPro(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (quotaAborted) {
      reject(new QuotaError('GEMINI_UNAVAILABLE'));
      return;
    }
    // run outside the repo so Gemini answers from the prompt instead of exploring files (tool calls are denied headless)
    const child = spawn('bash', [GEM_PATH, 'pro', prompt], {
      cwd: os.tmpdir(),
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
      finish(new Error(`gem pro timed out after ${Math.round(TIMEOUT_MS / 60000)} minutes`));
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
        finish(new Error(`gem pro exited with code ${code}${snippet ? `: ${snippet}` : ''}`));
        return;
      }
      finish(null, stdout);
    });
  });
}

function writeAtomicJsonl(file: string, rows: unknown[]): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp.${process.pid}.${Date.now()}`;
  writeJsonl(tmp, rows);
  fs.renameSync(tmp, file);
}

async function main(): Promise<void> {
  if (only) {
    const known = new Set(cards.map((c) => c.point_id));
    for (const id of only) {
      if (!known.has(id)) warn(`--only id not found in cards.jsonl: ${id}`);
    }
  }

  const selected = only ? cards.filter((c) => only.has(c.point_id)) : cards;
  const todo: Card[] = [];
  let skippedExisting = 0;
  for (const card of selected) {
    const outFile = path.join(outDir, `${card.point_id}.jsonl`);
    if (!force && fs.existsSync(outFile)) {
      skippedExisting++;
      continue;
    }
    todo.push(card);
  }

  fs.mkdirSync(outDir, { recursive: true });
  console.error(`C5: ${todo.length} points queued (${skippedExisting} skipped existing, jobs=${jobs})`);

  let next = 0;
  let writtenPoints = 0;
  let totalRows = 0;
  let failedPoints = 0;

  async function worker(): Promise<void> {
    while (!quotaAborted) {
      const idx = next++;
      if (idx >= todo.length) return;
      const card = todo[idx];
      const sources = pickSources(card.point_id);
      if (!sources.length) {
        console.error(`${card.point_id}: 0 rows written (no unused Tatoeba positives)`);
        continue;
      }

      const prompt = buildPrompt(card, sources);
      if (emitPrompts) {
        const qFile = p(`${config.paths.queue}/C5/${card.point_id}.md`);
        fs.mkdirSync(path.dirname(qFile), { recursive: true });
        fs.writeFileSync(qFile, prompt);
        writtenPoints++;
        console.error(`${card.point_id}: prompt written (${sources.length} sources)`);
        continue;
      }
      try {
        const stdout = await callGeminiPro(prompt);
        const rows = parseJsonLines(stdout);
        if (rows.length > 0) {
          writeAtomicJsonl(path.join(outDir, `${card.point_id}.jsonl`), rows);
          writtenPoints++;
          totalRows += rows.length;
          console.error(`${card.point_id}: ${rows.length} rows written`);
        } else {
          failedPoints++;
          // keep the raw reply so a failed point can be diagnosed
          fs.mkdirSync(p('out/c5-raw'), { recursive: true });
          fs.writeFileSync(p(`out/c5-raw/${card.point_id}.txt`), stdout);
          console.error(`${card.point_id}: 0 rows written (no valid JSONL parsed)`);
        }
      } catch (err) {
        if (err instanceof QuotaError || quotaAborted) {
          return;
        }
        failedPoints++;
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`${card.point_id}: 0 rows written (error: ${msg})`);
      }
    }
  }

  const workerCount = Math.min(jobs, Math.max(1, todo.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  if (quotaAborted) {
    console.error(
      `STOPPED: GEMINI_UNAVAILABLE (Gemini quota/capacity exhausted). Saved ${writtenPoints} points (${totalRows} rows) before stopping; re-run to resume.`
    );
    process.exit(1);
  }

  console.error(`C5 done: ${writtenPoints} points written (${totalRows} rows), ${failedPoints} failed, ${skippedExisting} skipped`);
  if (failedPoints > 0 && writtenPoints === 0) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
