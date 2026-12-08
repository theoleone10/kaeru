// D1: one point card per grammar point -> data/cards.jsonl (what the C3 prompt needs).
import { curriculum } from '../../../src/content/loader';
import { pointConfig } from '../../../src/sentence/precheck';
import feedback from '../../../content/sentences/feedback.json';
import { config, p, writeJsonl, warn } from '../src/lib';

const fb = feedback as unknown as Record<string, Record<string, string>>;
const titleOf = new Map(curriculum.map((x) => [x.id, x.title]));

const cards = curriculum.map((pt) => {
  const cfg = pointConfig(pt.id);
  if (!cfg) warn(`no points.json entry for ${pt.id}`);
  return {
    point_id: pt.id,
    level: pt.level,
    title: pt.title,
    meaning: pt.meaning,
    structure: pt.structure,
    formality: pt.formality ?? null,
    target_forms: cfg?.target_forms ?? [],
    sentence_prompts: cfg?.sentence_prompts ?? [],
    nuances: pt.nuances,
    common_mistakes: pt.common_mistakes,
    comparisons: (pt.comparisons ?? []).map((c) => ({ id: c.id, title: titleOf.get(c.id) ?? null, note: c.note })),
    examples: pt.examples.slice(0, 3).map((e) => ({ japanese: e.japanese, english: e.english })),
    hints: fb[pt.id] ?? {},
  };
});
writeJsonl(p(config.paths.data + '/cards.jsonl'), cards);
console.error(`wrote ${cards.length} cards`);
