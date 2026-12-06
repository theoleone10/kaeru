// D6: group by source_id, 90/10 stratified by level, gold set excluded -> data/train.jsonl, data/val.jsonl
import fs from 'node:fs';
import path from 'node:path';
import { config, p, readJsonl, writeJsonl, warn, grams, groupKey, jaccard, splitGroups } from '../src/lib';

const dataDir = p(config.paths.data);
let rows = readJsonl(path.join(dataDir, 'dataset.jsonl'));

const goldFile = p(config.paths.gold);
if (fs.existsSync(goldFile)) {
  // A gold sentence leaves training with its whole group (a positive, its kana copy and its corruptions), its exact
  // text, and anything close to it.
  const goldRows = readJsonl<{ text: string; group?: string }>(goldFile);
  const texts = new Set(goldRows.map((g) => g.text));
  const groups = new Set(goldRows.flatMap((g) => (g.group ? [g.group] : [])));
  const gold = goldRows.map((g) => grams(g.text, config.assemble.ngram));
  const before = rows.length;
  rows = rows.filter((r) => {
    if (texts.has(r.text) || groups.has(groupKey(r))) return false;
    const g = grams(r.text, config.assemble.ngram);
    return !gold.some((x) => jaccard(g, x) >= config.split.gold_jaccard);
  });
  console.error(`gold: dropped ${before - rows.length} rows that are, share a source with, or are close to a gold sentence`);
} else warn(`gold set not found (${config.paths.gold}); nothing excluded. Do not train before it exists`);

const val = splitGroups(rows, config.split.val_fraction);
writeJsonl(path.join(dataDir, 'val.jsonl'), rows.filter((r) => val.has(r)));
writeJsonl(path.join(dataDir, 'train.jsonl'), rows.filter((r) => !val.has(r)));
console.error(`train ${rows.length - val.size}, val ${val.size}`);
