import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import YAML from 'yaml';

export const ROOT = path.resolve(__dirname, '..');
export const REPO = path.resolve(ROOT, '..', '..');

export interface Config {
  seed: number;
  paths: Record<'data' | 'raw' | 'queue' | 'claude' | 'pilot' | 'corruptions' | 'reports', string>;
  tatoeba: {
    base: string; files: Record<'sentences' | 'user_languages', string>;
    native_level: number; max_download_bytes: number; max_unpacked_bytes: number; min_chars: number; max_chars: number;
  };
  positives: { cap_per_point: number; fill_below: number };
  c3: { per_point: { meaning: number; unnatural: number; ungrammatical: number }; min_chars: number; max_chars: number };
  c6: { per_point: number; min_chars: number; max_chars: number; max_chars_upper: number; eval_ngram: number; eval_jaccard: number };
  c4: { batch_size: number; pilot_batches: number; full_sample_rate: number };
  assemble: {
    correct_share: number; max_error_type_share: number; jaccard: number; ngram: number; disabled_rules: string[];
    pair_parents: boolean; length_buckets: number[]; min_bucket_correct_share: number;
  };
  split: { val_fraction: number };
  target_check?: { enabled: boolean; exempt_points: string[]; whole_token_points?: string[] };
  junk?: { sample_rate: number; eval_size: number; eval_seed: number };
}

export const config: Config = YAML.parse(fs.readFileSync(path.join(ROOT, 'config', 'pipeline.yaml'), 'utf8'));
export const p = (rel: string) => path.join(ROOT, rel);

export function readJsonl<T = any>(file: string): T[] {
  return fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
}
export function writeJsonl(file: string, rows: unknown[]): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
}
export function warn(msg: string): void {
  process.stderr.write(`WARN: ${msg}\n`);
}
/** Read a jsonl file that may not exist yet. Says so on stderr instead of crashing. */
export function readOptional<T = any>(file: string, what: string): T[] {
  if (!fs.existsSync(file)) {
    warn(`${what} not found (${path.relative(ROOT, file)}); continuing without it`);
    return [];
  }
  return readJsonl<T>(file);
}

export function pilotIds(): string[] {
  return JSON.parse(fs.readFileSync(p(config.paths.pilot), 'utf8')).points;
}

/** Stable pseudo-random order key: the same seed and key always give the same number. */
export function hashKey(key: string): string {
  return crypto.createHash('sha1').update(`${config.seed}:${key}`).digest('hex');
}
export const byHash = (key: (x: any) => string) => (a: any, b: any) => (hashKey(key(a)) < hashKey(key(b)) ? -1 : 1);

export const levelOf = (pointId: string): string => pointId.split('-')[0].toUpperCase();

// ---- near-duplicate detection ----
export function grams(text: string, n: number): Set<string> {
  const cs = [...text.replace(/[\s。、！？!?「」]/g, '')];
  const out = new Set<string>();
  if (cs.length <= n) out.add(cs.join(''));
  else for (let i = 0; i + n <= cs.length; i++) out.add(cs.slice(i, i + n).join(''));
  return out;
}
export function jaccard(a: Set<string>, b: Set<string>): number {
  let inter = 0;
  for (const g of a) if (b.has(g)) inter++;
  return inter / (a.size + b.size - inter || 1);
}

/** Keeps the first of every group of rows that are exact or near duplicates (5-gram Jaccard >= threshold) within one point. */
export function dedupe<T extends { text: string; point_id: string }>(
  rows: T[], threshold: number, n: number,
): { kept: T[]; dropped: number } {
  const kept: T[] = [];
  const index = new Map<string, Map<string, number[]>>(); // point -> gram -> kept indexes
  const sets: Set<string>[] = [];
  let dropped = 0;
  for (const r of rows) {
    const g = grams(r.text, n);
    let pi = index.get(r.point_id);
    if (!pi) index.set(r.point_id, (pi = new Map()));
    const cand = new Set<number>();
    for (const x of g) for (const i of pi.get(x) ?? []) cand.add(i);
    let dup = false;
    for (const i of cand) if (jaccard(g, sets[i]) >= threshold) { dup = true; break; }
    if (dup) { dropped++; continue; }
    const idx = kept.push(r) - 1;
    sets[idx] = g;
    for (const x of g) (pi.get(x) ?? pi.set(x, []).get(x)!).push(idx);
  }
  return { kept, dropped };
}

/** Takes n rows spread evenly over points, so common points can't crowd out rare ones. */
export function fairSample<T extends { id: string; point_id: string }>(rows: T[], n: number): T[] {
  // Own salt: 02_positives already kept the lowest hashes of the bare ids, so reusing them would favour points with big pools.
  const key = (r: T) => hashKey(`assemble:${r.id}`);
  const seen = new Map<string, number>();
  return [...rows].sort(byHash((r) => `assemble:${r.id}`))
    .map((r) => { const rank = seen.get(r.point_id) ?? 0; seen.set(r.point_id, rank + 1); return { r, rank, k: key(r) }; })
    .sort((a, b) => a.rank - b.rank || (a.k < b.k ? -1 : 1)).slice(0, n).map((x) => x.r);
}

// ---- group split ----
/** Group key: a positive, its kana copy and its corruptions share source_id. Tatoeba positives of one sentence share the part before '#'. */
export const groupKey = (r: { id: string; source_id?: string }): string => (r.source_id ?? r.id).split('#')[0];

/** 90/10 by whole groups, stratified by level. Returns the row indexes for validation. */
export function splitGroups<T extends { id: string; source_id?: string; level: string }>(rows: T[], valFraction: number): Set<T> {
  const val = new Set<T>();
  const byLevel = new Map<string, Map<string, T[]>>();
  for (const r of rows) {
    const lv = byLevel.get(r.level) ?? byLevel.set(r.level, new Map()).get(r.level)!;
    const k = groupKey(r);
    (lv.get(k) ?? lv.set(k, []).get(k)!).push(r);
  }
  for (const groups of byLevel.values()) {
    const total = [...groups.values()].reduce((s, g) => s + g.length, 0);
    let n = 0;
    for (const k of [...groups.keys()].sort((a, b) => (hashKey('split:' + a) < hashKey('split:' + b) ? -1 : 1))) {
      if (n >= total * valFraction) break;
      for (const r of groups.get(k)!) val.add(r);
      n += groups.get(k)!.length;
    }
  }
  return val;
}
