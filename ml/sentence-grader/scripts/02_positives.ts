// D2: correct sentences (Kaeru examples + Tatoeba) matched to points with the app's own precheck -> data/positives.jsonl
// Usage: tsx scripts/02_positives.ts [--pilot] [--refresh]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { curriculum } from '../../../src/content/loader';
import { normalizeSentence, precheck, usesTarget } from '../../../src/sentence/precheck';
import { config, p, writeJsonl, pilotIds, hashKey, warn } from '../src/lib';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const bz = require('seek-bzip') as { decode(buf: Buffer): Buffer };
const pilot = process.argv.includes('--pilot');
const refresh = process.argv.includes('--refresh');
const T = config.tatoeba;

/** Download one export into data/raw/ (cached). The file is untrusted: size-capped, magic-checked, only ever parsed as text. */
async function fetchExport(name: string): Promise<string> {
  const dir = p(config.paths.raw);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  if (refresh || !fs.existsSync(file)) {
    const res = await fetch(T.base + name);
    if (!res.ok) throw new Error(`download ${T.base + name}: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > T.max_download_bytes) throw new Error(`${name}: ${buf.length} bytes is over the cap`);
    if (buf.subarray(0, 3).toString('latin1') !== 'BZh') throw new Error(`${name}: not a bzip2 file`);
    fs.writeFileSync(file, buf);
    const manifestFile = path.join(dir, 'MANIFEST.json');
    const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};
    manifest[name] = { url: T.base + name, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), fetched: new Date().toISOString() };
    fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
  }
  const out = bz.decode(fs.readFileSync(file));
  if (out.length > T.max_unpacked_bytes) throw new Error(`${name}: unpacked size over the cap`);
  return out.toString('utf8');
}
const tsv = (text: string) => text.split('\n').filter(Boolean).map((l) => l.split('\t'));

interface Pos { id: string; text: string; point_id: string; source: 'kaeru' | 'tatoeba' }

async function main() {
  const wanted = pilot ? new Set(pilotIds()) : null;
  const points = curriculum.filter((pt) => !wanted || wanted.has(pt.id));
  if (wanted && points.length !== wanted.size) throw new Error('pilot.json names a point that is not in the curriculum');

  const byPoint = new Map<string, { kaeru: Pos[]; tatoeba: Pos[] }>(points.map((pt) => [pt.id, { kaeru: [], tatoeba: [] }]));

  // 1. Kaeru examples, labelled with their own point.
  for (const pt of points) {
    for (const e of pt.examples) {
      const text = normalizeSentence(e.japanese);
      if (!usesTarget(pt.id, text)) warn(`example ${e.id} does not match ${pt.id} target_forms`);
      byPoint.get(pt.id)!.kaeru.push({ id: `k-${e.id}`, text, point_id: pt.id, source: 'kaeru' });
    }
  }

  // 2. Tatoeba: owner is native (level 5) or the sentence has an English link; 5-40 chars; no ASCII letters.
  const [sentences, langs, links] = await Promise.all([T.files.sentences, T.files.user_languages, T.files.links].map(fetchExport));
  const natives = new Set(tsv(langs).filter((r) => r[0] === 'jpn' && Number(r[1]) === T.native_level).map((r) => r[2]));
  const linked = new Set(tsv(links).map((r) => r[0]));
  let total = 0, kept = 0;
  const seen = new Set<string>();
  for (const [sid, lang, raw, owner] of tsv(sentences)) {
    if (lang !== 'jpn' || !/^\d+$/.test(sid ?? '') || !raw) continue;
    total++;
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f]/.test(raw)) continue;
    if (!(linked.has(sid) || natives.has(owner))) continue;
    const text = normalizeSentence(raw);
    const n = [...text].length;
    if (n < T.min_chars || n > T.max_chars || /[A-Za-z]/.test(text) || seen.has(text)) continue;
    seen.add(text);
    kept++;
    for (const pt of points) {
      if (precheck(pt.id, text) === null) byPoint.get(pt.id)!.tatoeba.push({ id: `t${sid}#${pt.id}`, text, point_id: pt.id, source: 'tatoeba' });
    }
  }
  console.error(`tatoeba: ${total} jpn sentences, ${kept} after filters, ${natives.size} native owners, ${linked.size} linked`);

  // 3. Balance: Kaeru examples always stay; Tatoeba fills up to the cap by seeded sampling.
  const out: Pos[] = [];
  const fill: string[] = [];
  const counts: number[] = [];
  for (const pt of points) {
    const { kaeru, tatoeba } = byPoint.get(pt.id)!;
    const room = Math.max(0, config.positives.cap_per_point - kaeru.length);
    const pick = tatoeba.sort((a, b) => (hashKey(a.id) < hashKey(b.id) ? -1 : 1)).slice(0, room).sort((a, b) => (a.id < b.id ? -1 : 1));
    const all = [...kaeru, ...pick];
    out.push(...all);
    counts.push(all.length);
    console.error(`${pt.id}\t${all.length}\t(tatoeba matches ${tatoeba.length})`);
    if (all.length < config.positives.fill_below) fill.push(`${pt.id} ${config.positives.fill_below - all.length}`);
  }
  writeJsonl(p(config.paths.data + '/positives.jsonl'), out);
  fs.mkdirSync(p(config.paths.queue), { recursive: true });
  // One line per point: "<point_id> <how many correct sentences C3 must write>".
  fs.writeFileSync(p(config.paths.queue + '/C3-fill.txt'), fill.join('\n') + (fill.length ? '\n' : ''));
  const s = [...counts].sort((a, b) => a - b);
  console.error(`positives: ${out.length} rows, ${points.length} points; min ${s[0]} median ${s[s.length >> 1]} max ${s[s.length - 1]}; under ${config.positives.fill_below}: ${fill.length}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
