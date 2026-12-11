import { buildBackup, backupCounts, describeCounts, parseBackup } from '@/backup/format';
import { allLevelFiles, curriculum } from '@/content/loader';
import { migrate } from '@/db/migrations';
import { readAllForBackup, replaceAllFromBackup, resetPoint } from '@/db/repo';
import { calibrate, devGrader } from '@/sentence/grader';
import { hintFor } from '@/sentence/hints';
import { normalizeSentence, pointConfig, precheck, usesTarget } from '@/sentence/precheck';
import { getSentenceStatus, saveAttempt, sentenceDoneIds, type SentenceAttempt } from '@/sentence/repo';
import { DEFAULT_SETTINGS, sanitizeSettings } from '@/state/settings';
import feedback from '../content/sentences/feedback.json';
import { openNodeDb } from './helpers/nodeDb';

const at = (d: number, h = 12) => +new Date(2026, 10, d, h);

describe('sentence content', () => {
  it('has a config for every grammar point, and nothing else', () => {
    for (const p of curriculum) expect(pointConfig(p.id)).toBeDefined();
    const ids = new Set(curriculum.map((p) => p.id));
    const cfg = require('../content/sentences/points.json').points as Record<string, unknown>;
    for (const id of Object.keys(cfg)) expect(ids.has(id)).toBe(true);
  });

  it("matches every example's cloze target with the point's own target forms", () => {
    for (const f of allLevelFiles) {
      for (const p of f.points) for (const e of p.examples) expect([p.id, e.id, usesTarget(p.id, e.japanese)]).toEqual([p.id, e.id, true]);
    }
  });

  it('has generic hints for every error type', () => {
    for (const k of ['missing_target', 'copied', 'too_short', 'only_target', 'too_long', 'not_japanese', 'multiple', 'connection', 'meaning', 'register', 'particle', 'lookalike', 'ungrammatical', 'unnatural']) {
      expect((feedback._generic as Record<string, string>)[k]).toBeTruthy();
    }
    expect(hintFor('n5-mo', 'missing_target')).toContain('Use ');
    expect(hintFor('n5-mo', 'missing_target')).not.toContain('{title}');
    expect(hintFor('n3-sae-ba', 'only_target')).toContain('〜さえ〜ば');
    expect(hintFor('n3-sae-ba', 'only_target')).not.toContain('{title}');
  });

  const ERROR_TYPES = Object.keys(feedback._generic);
  const table = feedback as unknown as Record<string, Record<string, string>>;

  it('keys hints by real point ids and known error types only', () => {
    const ids = new Set(curriculum.map((p) => p.id));
    for (const [key, hints] of Object.entries(table)) {
      if (key === '$schema') continue;
      expect([key, key === '_generic' || ids.has(key)]).toEqual([key, true]);
      for (const [type, text] of Object.entries(hints)) {
        expect([key, type, ERROR_TYPES.includes(type)]).toEqual([key, type, true]);
        expect(text.trim().length).toBeGreaterThan(0);
      }
    }
  });

  // Levels whose sentence content is written (task C1). Add a level here once it's done.
  const LEVELS_WITH_CONTENT = ['N5', 'N4', 'N3', 'N2', 'N1'];

  describe('corruption rules (C2)', () => {
    type Rules = {
      connection?: { slot: string; from: string[]; to: string[] }[];
      particle?: { from: string; to: string[] }[];
      register?: string;
      lookalike?: { swap: string; with: string; error: string }[];
      drop?: { from: string; to: string }[];
      note?: string;
    };
    const rules = require('../ml/sentence-grader/config/corruptions.json').points as Record<string, Rules>;
    const forms: string[] = require('../ml/sentence-grader/config/corruptions.schema.json').$defs.form.enum;

    it('has rules for every grammar point, and nothing else', () => {
      const ids = new Set(curriculum.map((p) => p.id));
      for (const p of curriculum) expect([p.id, Boolean(rules[p.id])]).toEqual([p.id, true]);
      for (const id of Object.keys(rules)) expect([id, ids.has(id)]).toEqual([id, true]);
    });

    it('gives every point at least one operation, or a note saying why not', () => {
      for (const [id, r] of Object.entries(rules)) {
        const ops = ['connection', 'particle', 'register', 'lookalike', 'drop'].filter((k) => k in r);
        expect([id, ops.length > 0 || Boolean(r.note)]).toEqual([id, true]);
      }
    });

    it('uses known forms, and never swaps something for itself', () => {
      for (const [id, r] of Object.entries(rules)) {
        for (const c of r.connection ?? []) {
          expect([id, ['before', 'after'].includes(c.slot)]).toEqual([id, true]);
          for (const f of [...c.from, ...c.to]) expect([id, f, forms.includes(f)]).toEqual([id, f, true]);
          expect([id, c.to.filter((f) => c.from.includes(f))]).toEqual([id, []]);
        }
        for (const p of r.particle ?? []) expect([id, p.to.includes(p.from)]).toEqual([id, false]);
        if (r.register) expect([id, ['casual', 'polite', 'formal'].includes(r.register)]).toEqual([id, true]);
        for (const l of r.lookalike ?? []) {
          expect([id, l.with !== l.swap, ['lookalike', 'meaning', 'connection', 'register'].includes(l.error)]).toEqual([id, true, true]);
        }
        for (const d of r.drop ?? []) expect([id, d.to !== d.from]).toEqual([id, true]);
      }
    });

    // D4 needs a corrupted sentence to still use the target (except drop), so the piece it swaps must be the target.
    it('swaps and drops only text that matches the point', () => {
      for (const [id, r] of Object.entries(rules)) {
        for (const l of r.lookalike ?? []) expect([id, l.swap, usesTarget(id, l.swap)]).toEqual([id, l.swap, true]);
        for (const d of r.drop ?? []) expect([id, d.from, usesTarget(id, d.from)]).toEqual([id, d.from, true]);
      }
    });
  });

  it.each(LEVELS_WITH_CONTENT)('has prompts and hints for every %s point', (level) => {
    const points = curriculum.filter((p) => p.level === level);
    expect(points.length).toBeGreaterThan(0);
    for (const p of points) {
      const cfg = pointConfig(p.id);
      expect([p.id, (cfg?.sentence_prompts ?? []).length >= 1 && (cfg?.sentence_prompts ?? []).length <= 3]).toEqual([p.id, true]);
      const hints = table[p.id] ?? {};
      expect([p.id, Boolean(hints.connection), Boolean(hints.meaning)]).toEqual([p.id, true, true]);
      // A lesson that compares itself with other points should say how it differs.
      if (p.comparisons?.length) expect([p.id, Boolean(hints.lookalike)]).toEqual([p.id, true]);
      expect(hintFor(p.id, 'connection')).not.toContain('{title}');
    }
  });
});

describe('precheck', () => {
  const point = curriculum.find((p) => p.id === 'n3-tte')!;

  it('passes an original sentence that uses the point', () => {
    expect(precheck(point.id, 'あの映画って、本当に面白いの？')).toBeNull();
  });

  it('catches short, long, non-Japanese, missing and multiple sentences', () => {
    expect(precheck(point.id, 'って')).toBe('too_short');
    expect(precheck(point.id, 'あ'.repeat(81) + 'って')).toBe('too_long');
    expect(precheck(point.id, 'this is not japanese tte')).toBe('not_japanese');
    expect(precheck(point.id, '明日は雨が降ります。')).toBe('missing_target');
    expect(precheck(point.id, '彼、来ないって。明日は雨だって。')).toBe('multiple');
  });

  it('rejects bare target forms and keyboard-mash filler, while passing short valid sentences', () => {
    expect(precheck('n3-sae-ba', 'さえあれば')).toBe('only_target');
    expect(precheck('n3-sae-ba', 'さえあれば。')).toBe('only_target');
    expect(precheck('n5-ja-arimasen', 'じゃありません')).toBe('only_target');
    expect(precheck('n5-ja-arimasen', 'じゃありません。')).toBe('only_target');
    expect(precheck('n5-desu', 'あいうえおです。')).toBe('only_target');
    expect(precheck('n3-sae-ba', 'あいうえおさえあれば')).toBe('only_target');
    expect(precheck('n5-desu', 'かきくけこです')).toBe('only_target');
    expect(precheck('n5-desu', 'アイウエオです。')).toBe('only_target');
    expect(precheck('n5-desu', 'ああああです。')).toBe('only_target');
    expect(precheck('n5-desu', '猫です。')).toBeNull();
    expect(precheck('n5-desu', 'きれいです。')).toBeNull();
    expect(precheck('n3-sae-ba', '時間さえあれば行きます。')).toBeNull();
  });

  it('never flags any lesson example as only_target', () => {
    const rejected: [string, string, string][] = [];
    let checked = 0;
    for (const f of allLevelFiles) {
      for (const p of f.points) {
        for (const e of p.examples) {
          checked++;
          if (precheck(p.id, e.japanese) === 'only_target') {
            rejected.push([p.id, e.id, e.japanese]);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect(rejected).toEqual([]);
  });

  it('lets a sentence-conjunction point take a linked pair, and only that', () => {
    const id = 'n5-conjunctions';
    expect(precheck(id, '私の部屋は広いです。でも、ちょっと寒いです。')).toBeNull();
    expect(precheck(id, '「京都は古い町です。」そして、お寺が多いです。')).toBeNull();
    expect(precheck(id, 'でも、ちょっと狭いです。')).toBeNull();
    expect(precheck(id, '部屋は広いです。窓も大きいです。でも、寒いです。')).toBe('multiple');
    expect(precheck(id, '部屋は広いです。窓が大きいです。でも、寒い。')).toBe('multiple');
    expect(precheck(id, '部屋は広いです。とても、でも寒いです。')).toBe('multiple');
    expect(precheck(id, '。でも、ちょっと寒いです。')).toBe('multiple');
    expect(precheck('n3-tte', '彼、来ないって。でも、明日は来るって。')).toBe('multiple');
  });

  it('allows closing quotes and brackets after the last full stop', () => {
    expect(precheck(point.id, '「彼、会社を辞めるんだって。」')).not.toBe('multiple');
  });

  it('rejects copies of the lesson examples, even with small changes', () => {
    expect(precheck(point.id, point.examples[0].japanese)).toBe('copied');
    expect(precheck(point.id, point.examples[0].japanese.replace('。', '！'))).toBe('copied');
  });

  it('normalizes full-width ASCII and zero-width characters', () => {
    expect(normalizeSentence('ＡＢＣ​って？ ')).toBe('ABCって？');
  });
});

describe('grading', () => {
  it('dev grader: prechecks decide, otherwise correct', async () => {
    expect(await devGrader.grade('n3-tte', '明日は雨です。')).toMatchObject({ verdict: 'incorrect', errorType: 'missing_target', modelVersion: 'precheck' });
    expect(await devGrader.grade('n3-tte', 'あの映画って、本当に面白いの？')).toMatchObject({ verdict: 'correct', errorType: null });
  });

  it('calibrate: bands and top error type', () => {
    const t = { global: { accept: 0.8, reject: 0.3 } };
    const types = ['connection', 'meaning', 'register'];
    expect(calibrate(3, [0, 0, 0], types, 1, t)).toMatchObject({ verdict: 'correct', errorType: null });
    expect(calibrate(0, [0, 0, 0], types, 1, t)).toMatchObject({ verdict: 'unsure', errorType: null });
    expect(calibrate(-3, [0.1, 2, -1], types, 1, t)).toMatchObject({ verdict: 'incorrect', errorType: 'meaning' });
  });
});

describe('settings', () => {
  it('sentence practice is on by default and survives older settings', () => {
    expect(DEFAULT_SETTINGS.sentencePracticeEnabled).toBe(true);
    expect(sanitizeSettings({}).sentencePracticeEnabled).toBe(true);
    expect(sanitizeSettings({}).graderAutoDownload).toBe(true);
    expect(sanitizeSettings({ sentencePracticeEnabled: false }).sentencePracticeEnabled).toBe(false);
    expect(sanitizeSettings({ sentencePracticeEnabled: 'yes' }).sentencePracticeEnabled).toBe(true);
  });
});

describe('sentence attempts', () => {
  const attempt = (over: Partial<SentenceAttempt>): SentenceAttempt => ({
    grammar_id: 'n3-tte',
    sentence: 'あの映画って、面白いの？',
    verdict: 'incorrect',
    error_type: 'meaning',
    source: 'lesson',
    model_version: 'dev',
    created_at: at(1),
    ...over,
  });

  it('is done once any attempt is correct, keeping the latest correct one', async () => {
    const db = openNodeDb();
    await migrate(db);
    await saveAttempt(db, attempt({ created_at: at(1) }));
    expect((await getSentenceStatus(db, 'n3-tte')).done).toBe(false);
    await saveAttempt(db, attempt({ verdict: 'correct', error_type: null, sentence: 'A', created_at: at(2) }));
    await saveAttempt(db, attempt({ verdict: 'correct', error_type: null, sentence: 'B', created_at: at(3) }));
    await saveAttempt(db, attempt({ created_at: at(4) }));
    const s = await getSentenceStatus(db, 'n3-tte');
    expect(s.done).toBe(true);
    expect(s.best?.sentence).toBe('B');
    expect(s.lastAttempt?.verdict).toBe('incorrect');
    expect([...(await sentenceDoneIds(db))]).toEqual(['n3-tte']);
    await resetPoint(db, 'n3-tte');
    expect((await getSentenceStatus(db, 'n3-tte')).done).toBe(false);
  });

  it('round-trips through a v6 backup and keeps the phone’s own on an older one', async () => {
    const db = openNodeDb();
    await migrate(db);
    await saveAttempt(db, attempt({ verdict: 'correct', error_type: null }));
    const data = await readAllForBackup(db);
    const file = parseBackup(JSON.stringify(buildBackup(data, at(5))));
    expect(file.sentence_attempts).toHaveLength(1);
    expect(backupCounts(file).sentencesDone).toBe(1);
    expect(describeCounts({ ...backupCounts(file), points: 0, reviews: 0 })).toBe('1 sentence');

    const other = openNodeDb();
    await migrate(other);
    await replaceAllFromBackup(other, file, at(5));
    expect((await getSentenceStatus(other, 'n3-tte')).done).toBe(true);

    // A v5 file has no sentence_attempts: restoring it keeps what the phone has.
    const { sentence_attempts: _s, ...v5 } = file;
    await replaceAllFromBackup(other, { ...v5 }, at(6));
    expect((await getSentenceStatus(other, 'n3-tte')).done).toBe(true);
  });

  it('rejects malformed attempts in a backup', () => {
    const base = buildBackup({ cards: [], review_logs: [], example_seen: [], settings: {}, activities: [], time_entries: [] }, at(1));
    expect(() => parseBackup(JSON.stringify({ ...base, sentence_attempts: [{ grammar_id: 'x', verdict: 'maybe' }] }))).toThrow('sentence_attempts[0]');
  });
});
