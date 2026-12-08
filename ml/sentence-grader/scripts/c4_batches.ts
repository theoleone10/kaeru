// Builds the C4 spot-check batches from data/corruptions.jsonl: data/c4_batches/<batch>.jsonl and queue/C4.txt.
// Pilot (default): config c4.pilot_batches batches. Full run: --full samples c4.full_sample_rate of all corruptions.
// Sampling is seeded and round-robin over rule_id, so every rule gets checked even if it is rare.
import fs from 'node:fs';
import path from 'node:path';
import { config, p, readJsonl, writeJsonl, byHash, pilotIds } from '../src/lib';

const full = process.argv.includes('--full');
const file = p(config.paths.data + '/corruptions.jsonl');
if (!fs.existsSync(file)) { console.error('data/corruptions.jsonl not found; run the Python step 04_corrupt.py first'); process.exit(2); }
const ids = full ? null : new Set(pilotIds());
const all = readJsonl(file).filter((r) => !ids || ids.has(r.point_id));
const buckets = new Map<string, any[]>();
for (const r of all) (buckets.get(r.rule_id) ?? buckets.set(r.rule_id, []).get(r.rule_id)!).push(r);
const lists = [...buckets.keys()].sort().map((k) => buckets.get(k)!.sort(byHash((x) => x.id)));
const want = full ? Math.round(all.length * config.c4.full_sample_rate) : config.c4.pilot_batches * config.c4.batch_size;
const pick: any[] = [];
for (let i = 0; pick.length < want && lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length && pick.length < want) pick.push(l[i]);
pick.sort(byHash((x) => 'c4:' + x.id));
const dir = p(config.paths.data + '/c4_batches');
const names: string[] = [];
for (let i = 0; i * config.c4.batch_size < pick.length; i++) {
  const name = `C4-${String(i + 1).padStart(2, '0')}`;
  names.push(name);
  writeJsonl(path.join(dir, name + '.jsonl'), pick.slice(i * config.c4.batch_size, (i + 1) * config.c4.batch_size));
}
fs.writeFileSync(p(config.paths.queue + '/C4.txt'), names.join('\n') + '\n');
console.error(`${pick.length} of ${all.length} corruptions in ${names.length} batches, ${buckets.size} rules`);
