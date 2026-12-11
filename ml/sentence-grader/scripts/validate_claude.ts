// Validates Claude/Gemini C3/C4/C5/C6 outputs (spec 7.5.1). Bad lines move to data/claude/rejects.jsonl and the file keeps only good lines.
// A queue item gets queue/<task>/<id>.done only when its file is complete and clean; otherwise the marker is removed (back in the queue).
import fs from 'node:fs';
import path from 'node:path';
import { curriculum } from '../../../src/content/loader';
import { normalizeSentence, precheck } from '../../../src/sentence/precheck';
import { config, p, readJsonl, warn, levelOf, grams, jaccard } from '../src/lib';

const claudeDir = p(config.paths.claude);
const rejectsFile = path.join(claudeDir, 'rejects.jsonl');
const REGISTERS = ['casual', 'polite', 'written'];
const WRONG = ['meaning', 'unnatural', 'ungrammatical'];
const C5_WRONG = ['meaning', 'unnatural', 'ungrammatical', 'particle', 'register', 'lookalike'];
let rejectCount = 0;
// --only a,b,c limits C3/C4/C5 to those point ids / batch names so parallel sessions don't touch each other's files
const onlyArg = process.argv.indexOf('--only');
const only = onlyArg >= 0 ? new Set((process.argv[onlyArg + 1] ?? '').split(',')) : null;
const want = (f: string) => !only || only.has(path.basename(f, '.jsonl'));
// --task C3|C4|C5|C6 limits validation to the listed task(s)
const taskArg = process.argv.indexOf('--task');
const tasks = taskArg >= 0 ? new Set((process.argv[taskArg + 1] ?? '').toUpperCase().split(',').filter(Boolean)) : null;
const runTask = (t: string) => !tasks || tasks.has(t);

function reject(task: string, id: string, line: string, reason: string) {
  fs.appendFileSync(rejectsFile, JSON.stringify({ task, id, reason, line }) + '\n');
  rejectCount++;
}
function parse(file: string): { line: string; obj: any }[] {
  return fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).map((line) => {
    try { return { line, obj: JSON.parse(line) }; } catch { return { line, obj: null }; }
  });
}
const done = (task: string, id: string, ok: boolean) => {
  const f = p(`${config.paths.queue}/${task}/${id}.done`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  if (ok) fs.writeFileSync(f, ''); else fs.rmSync(f, { force: true });
};
const words = (s: unknown) => (typeof s === 'string' ? s.trim().split(/\s+/).filter(Boolean).length : 99);

// Level vocabulary is a proxy (there is no JLPT word list in the repo): kanji seen in the lessons up to this level plus the starter deck.
const LV = ['N5', 'N4', 'N3', 'N2', 'N1'];
const kanjiRe = /[㐀-鿿]/gu;
const known = new Map<string, Set<string>>();
function knownKanji(level: string): Set<string> {
  if (!known.has(level)) {
    const s = new Set<string>();
    const upTo = LV.indexOf(level);
    for (const pt of curriculum) if (LV.indexOf(pt.level) <= upTo) for (const e of pt.examples) for (const k of e.japanese.match(kanjiRe) ?? []) s.add(k);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    for (const w of require('../../../content/starter-words.json').words) for (const k of (w[0] + w[3]).replace(/\{([^|}]*)\|[^}]*\}/g, '$1').match(kanjiRe) ?? []) s.add(k);
    known.set(level, s);
  }
  return known.get(level)!;
}

// ---------- shared positives for C3/C5 dedupe ----------
const posText = new Map<string, Set<string>>();
if (runTask('C3') || runTask('C5') || runTask('C6')) {
  const positives = fs.existsSync(p(config.paths.data + '/positives.jsonl')) ? readJsonl(p(config.paths.data + '/positives.jsonl')) : [];
  if (!positives.length) warn('data/positives.jsonl missing; duplicate check against positives skipped');
  for (const x of positives) (posText.get(x.point_id) ?? posText.set(x.point_id, new Set()).get(x.point_id)!).add(x.text);
}

// ---------- C3 ----------
if (runTask('C3')) {
  const fillFile = p(config.paths.queue + '/C3-fill.txt');
  const fillNeed = new Map<string, number>(fs.existsSync(fillFile) ? fs.readFileSync(fillFile, 'utf8').split('\n').filter(Boolean).map((l) => l.split(/\s+/)).map(([id, n]) => [id, Number(n)]) : []);

  const c3Dir = path.join(claudeDir, 'C3');
  const c3Files = fs.existsSync(c3Dir) ? fs.readdirSync(c3Dir).filter((f) => f.endsWith('.jsonl') && want(f)).sort() : [];
  if (!c3Files.length && !only) warn('no C3 outputs in data/claude/C3 yet');
  for (const f of c3Files) {
    const pid = path.basename(f, '.jsonl');
    const good: string[] = [];
    const seen = new Set<string>();
    const n: Record<string, number> = { correct: 0, meaning: 0, unnatural: 0, ungrammatical: 0 };
    let bad = 0;
    for (const { line, obj } of parse(path.join(c3Dir, f))) {
      const why = (() => {
        if (!obj || typeof obj !== 'object') return 'not a JSON object';
        if (typeof obj.text !== 'string') return 'text must be a string';
        const text = normalizeSentence(obj.text);
        const len = [...text].length;
        if (len < config.c3.min_chars || len > config.c3.max_chars) return `text must be ${config.c3.min_chars}-${config.c3.max_chars} characters, got ${len}`;
        if (obj.label !== 'correct' && obj.label !== 'incorrect') return 'label must be correct or incorrect';
        if (obj.label === 'correct' && obj.error_type !== null) return 'error_type must be null for a correct sentence';
        if (obj.label === 'incorrect' && !WRONG.includes(obj.error_type)) return `error_type must be one of ${WRONG.join('|')}`;
        if (!REGISTERS.includes(obj.register)) return `register must be one of ${REGISTERS.join('|')}`;
        if (typeof obj.note !== 'string' || words(obj.note) > 15) return 'note must be a string of at most 15 words';
        const pc = precheck(pid, text);
        if (pc) return `precheck: ${pc}`;
        if (seen.has(text) || posText.get(pid)?.has(text)) return 'duplicate';
        seen.add(text);
        return null;
      })();
      if (why) { bad++; reject('C3', pid, line, why); continue; }
      good.push(line);
      n[obj.label === 'correct' ? 'correct' : obj.error_type]++;
      const unknown = new Set((obj.text.match(kanjiRe) ?? []).filter((k: string) => !knownKanji(levelOf(pid)).has(k)));
      if (unknown.size > 2) warn(`${pid}: kanji beyond ${levelOf(pid)} lessons (${[...unknown].join('')}) in ${obj.text}`);
    }
    if (bad) fs.writeFileSync(path.join(c3Dir, f), good.map((l) => l + '\n').join(''));
    const short = [
      ...Object.entries(config.c3.per_point).filter(([k, v]) => n[k] < v).map(([k, v]) => `${k} ${n[k]}/${v}`),
      ...(n.correct < (fillNeed.get(pid) ?? 0) ? [`correct ${n.correct}/${fillNeed.get(pid)}`] : []),
    ];
    const ok = !bad && !short.length;
    done('C3', pid, ok);
    console.error(`C3 ${pid}: ${good.length} ok, ${bad} rejected${short.length ? ', short: ' + short.join(', ') : ''}${ok ? ', done' : ''}`);
  }
}

// ---------- C4 ----------
if (runTask('C4')) {
  const c4Dir = path.join(claudeDir, 'C4');
  const c4Files = fs.existsSync(c4Dir) ? fs.readdirSync(c4Dir).filter((f) => f.endsWith('.jsonl') && want(f)).sort() : [];
  if (!c4Files.length && !only) warn('no C4 outputs in data/claude/C4 yet');
  for (const f of c4Files) {
    const batch = path.basename(f, '.jsonl');
    const inFile = p(`${config.paths.data}/c4_batches/${batch}.jsonl`);
    if (!fs.existsSync(inFile)) { warn(`C4 ${batch}: no input batch ${inFile}; run c4_batches.ts`); continue; }
    const want = new Set(readJsonl(inFile).map((r) => r.id));
    const seen = new Set<string>();
    const good: string[] = [];
    let bad = 0;
    for (const { line, obj } of parse(path.join(c4Dir, f))) {
      const why = !obj || typeof obj !== 'object' ? 'not a JSON object'
        : !want.has(obj.id) ? 'id is not in this batch'
        : seen.has(obj.id) ? 'duplicate id'
        : typeof obj.really_wrong !== 'boolean' || typeof obj.error_type_ok !== 'boolean' ? 'really_wrong and error_type_ok must be booleans'
        : typeof obj.note !== 'string' || words(obj.note) > 15 ? 'note must be a string of at most 15 words' : null;
      if (why) { bad++; reject('C4', batch, line, why); continue; }
      seen.add(obj.id);
      good.push(line);
    }
    if (bad) fs.writeFileSync(path.join(c4Dir, f), good.map((l) => l + '\n').join(''));
    const ok = !bad && seen.size === want.size;
    done('C4', batch, ok);
    console.error(`C4 ${batch}: ${good.length}/${want.size} ok, ${bad} rejected${ok ? ', done' : ''}`);
  }
}

// ---------- C5 ----------
if (runTask('C5')) {
  const c5Dir = path.join(claudeDir, 'C5');
  const c5Files = fs.existsSync(c5Dir) ? fs.readdirSync(c5Dir).filter((f) => f.endsWith('.jsonl') && want(f)).sort() : [];
  if (!c5Files.length && !only) warn('no C5 outputs in data/claude/C5 yet');
  for (const f of c5Files) {
    const pid = path.basename(f, '.jsonl');
    const good: string[] = [];
    const seen = new Set<string>();
    let bad = 0;
    for (const { line, obj } of parse(path.join(c5Dir, f))) {
      const why = (() => {
        if (!obj || typeof obj !== 'object') return 'not a JSON object';
        if (typeof obj.text !== 'string') return 'text must be a string';
        if (obj.source_text !== undefined && obj.source_text !== null && typeof obj.source_text !== 'string') return 'source_text must be a string';
        const text = normalizeSentence(obj.text);
        const len = [...text].length;
        // C5 edits Tatoeba sentences, which run up to tatoeba.max_chars, so it gets that limit rather than C3's
        if (len < config.c3.min_chars || len > config.tatoeba.max_chars) return `text must be ${config.c3.min_chars}-${config.tatoeba.max_chars} characters, got ${len}`;
        if (obj.label !== 'incorrect') return 'label must be incorrect';
        if (!C5_WRONG.includes(obj.error_type)) return `error_type must be one of ${C5_WRONG.join('|')}`;
        if (!REGISTERS.includes(obj.register)) return `register must be one of ${REGISTERS.join('|')}`;
        if (typeof obj.note !== 'string' || words(obj.note) > 15) return 'note must be a string of at most 15 words';
        const pc = precheck(pid, text);
        if (pc) return `precheck: ${pc}`;
        if (seen.has(text) || posText.get(pid)?.has(text)) return 'duplicate';
        seen.add(text);
        return null;
      })();
      if (why) { bad++; reject('C5', pid, line, why); continue; }
      good.push(line);
      const unknown = new Set((obj.text.match(kanjiRe) ?? []).filter((k: string) => !knownKanji(levelOf(pid)).has(k)));
      if (unknown.size > 2) warn(`${pid}: kanji beyond ${levelOf(pid)} lessons (${[...unknown].join('')}) in ${obj.text}`);
    }
    if (bad) fs.writeFileSync(path.join(c5Dir, f), good.map((l) => l + '\n').join(''));
    console.error(`C5 ${pid}: ${good.length} ok, ${bad} rejected`);
  }
}
// ---------- C6 (r5): learner-style correct answers ----------
if (runTask('C6')) {
  const c6 = config.c6;
  // The held-out learner eval (E1) must not leak into training: exact copies and close paraphrases are rejected.
  const evalDir = p('eval/learner');
  const evalGrams = new Map<string, Set<string>[]>();
  for (const f of fs.existsSync(evalDir) ? fs.readdirSync(evalDir).filter((x) => x.endsWith('.jsonl')) : []) {
    for (const r of readJsonl<{ point_id: string; text: string }>(path.join(evalDir, f))) {
      (evalGrams.get(r.point_id) ?? evalGrams.set(r.point_id, []).get(r.point_id)!).push(grams(normalizeSentence(r.text), c6.eval_ngram));
    }
  }
  const c6Dir = path.join(claudeDir, 'C6');
  const c6Files = fs.existsSync(c6Dir) ? fs.readdirSync(c6Dir).filter((f) => f.endsWith('.jsonl') && want(f)).sort() : [];
  if (!c6Files.length && !only) warn('no C6 outputs in data/claude/C6 yet');
  for (const f of c6Files) {
    const pid = path.basename(f, '.jsonl');
    const max = ['N2', 'N1'].includes(levelOf(pid)) ? c6.max_chars_upper : c6.max_chars;
    const good: string[] = [];
    const seen = new Set<string>();
    let bad = 0;
    for (const { line, obj } of parse(path.join(c6Dir, f))) {
      const why = (() => {
        if (!obj || typeof obj !== 'object') return 'not a JSON object';
        if (typeof obj.text !== 'string') return 'text must be a string';
        const text = normalizeSentence(obj.text);
        const len = [...text].length;
        if (len < c6.min_chars || len > max) return `text must be ${c6.min_chars}-${max} characters, got ${len}`;
        if (obj.label !== 'correct') return 'label must be correct';
        if (!REGISTERS.includes(obj.register)) return `register must be one of ${REGISTERS.join('|')}`;
        if (typeof obj.situation !== 'string' || words(obj.situation) > 12) return 'situation must be a string of at most 12 words';
        const pc = precheck(pid, text);
        if (pc) return `precheck: ${pc}`;
        if (seen.has(text) || posText.get(pid)?.has(text)) return 'duplicate';
        const g = grams(text, c6.eval_ngram);
        if ((evalGrams.get(pid) ?? []).some((e) => jaccard(g, e) >= c6.eval_jaccard)) return 'too close to a held-out eval sentence; write a different one';
        seen.add(text);
        return null;
      })();
      if (why) { bad++; reject('C6', pid, line, why); continue; }
      good.push(line);
      const unknown = new Set((obj.text.match(kanjiRe) ?? []).filter((k: string) => !knownKanji(levelOf(pid)).has(k)));
      if (unknown.size > 2) warn(`${pid}: kanji beyond ${levelOf(pid)} lessons (${[...unknown].join('')}) in ${obj.text}`);
    }
    if (bad) fs.writeFileSync(path.join(c6Dir, f), good.map((l) => l + '\n').join(''));
    const ok = !bad && good.length >= c6.per_point;
    done('C6', pid, ok);
    console.error(`C6 ${pid}: ${good.length} ok, ${bad} rejected${good.length < c6.per_point ? `, short: ${good.length}/${c6.per_point}` : ''}${ok ? ', done' : ''}`);
  }
}
if (rejectCount) console.error(`${rejectCount} lines rejected (data/claude/rejects.jsonl); their items are back in the queue`);
