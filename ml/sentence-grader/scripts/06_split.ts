// D6: group by source_id, 90/10 stratified by level -> data/train.jsonl, data/val.jsonl
import path from 'node:path';
import { config, p, readJsonl, writeJsonl, splitGroups } from '../src/lib';

const dataDir = p(config.paths.data);
const rows = readJsonl(path.join(dataDir, 'dataset.jsonl'));

const val = splitGroups(rows, config.split.val_fraction);
writeJsonl(path.join(dataDir, 'val.jsonl'), rows.filter((r) => val.has(r)));
writeJsonl(path.join(dataDir, 'train.jsonl'), rows.filter((r) => !val.has(r)));
console.error(`train ${rows.length - val.size}, val ${val.size}`);
