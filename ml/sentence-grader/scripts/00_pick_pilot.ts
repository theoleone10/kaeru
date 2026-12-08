// Picks the 40 pilot points (20 N5 + 20 N2) and writes config/pilot.json. Deterministic: same config, same pick.
import fs from 'node:fs';
import { config, p, hashKey } from '../src/lib';

const OPS = ['connection', 'particle', 'register', 'lookalike', 'drop'] as const;
const cfg = JSON.parse(fs.readFileSync(p(config.paths.corruptions), 'utf8')).points as Record<string, Record<string, unknown>>;
const ids = Object.keys(cfg).filter((id) => OPS.some((o) => cfg[id][o]));

const pick: string[] = [];
for (const level of ['n5', 'n2']) {
  const pool = ids.filter((id) => id.startsWith(level + '-')).sort();
  const chosen: string[] = [];
  const count: Record<string, number> = Object.fromEntries(OPS.map((o) => [o, 0]));
  const opsOf = (id: string) => OPS.filter((o) => cfg[id][o]);
  while (chosen.length < 20) {
    const left = pool.filter((id) => !chosen.includes(id));
    // Serve the least-represented operation that still has candidates; among its points prefer ones that also help other thin operations.
    const op = OPS.filter((o) => left.some((id) => cfg[id][o])).sort((a, b) => count[a] - count[b] || OPS.indexOf(b) - OPS.indexOf(a))[0];
    const score = (id: string) => opsOf(id).reduce((s, o) => s + 1 / (1 + count[o]), 0);
    const best = left.filter((id) => cfg[id][op]).sort((a, b) => score(b) - score(a) || (hashKey(a) < hashKey(b) ? -1 : 1))[0];
    chosen.push(best);
    for (const o of opsOf(best)) count[o]++;
  }
  console.error(level, JSON.stringify(count));
  pick.push(...chosen.sort());
}
fs.writeFileSync(p(config.paths.pilot), JSON.stringify({ points: pick }) + '\n');
console.error(`wrote ${pick.length} points to ${config.paths.pilot}`);
