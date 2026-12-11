import { targetSpan } from '@/sentence/precheck';
import { nextReviewIn, pointProgress } from '@/srs/pointProgress';
import { State, type StoredCard } from '@/srs/scheduler';

const at = (d: number, h = 12) => +new Date(2026, 10, d, h);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function card(over: Partial<StoredCard> = {}): StoredCard {
  return {
    grammar_id: 'n4-tara',
    level: 'N4',
    due: at(13),
    stability: 12.4,
    difficulty: 5,
    elapsed_days: 0,
    scheduled_days: 9,
    learning_steps: 0,
    reps: 8,
    lapses: 0,
    state: State.Review,
    last_review: at(4),
    learned_at: at(2),
    suspended: 0,
    ...over,
  };
}

describe('nextReviewIn', () => {
  const now = at(10);
  it('counts minutes, hours, then days, then gives a date', () => {
    expect(nextReviewIn(now + 25 * 60_000, now)).toBe('in 25 min');
    expect(nextReviewIn(now + 5 * HOUR, now)).toBe('in 5 h');
    expect(nextReviewIn(now + DAY, now)).toBe('in 1 day');
    expect(nextReviewIn(now + 3 * DAY, now)).toBe('in 3 days');
    expect(nextReviewIn(now + 30 * DAY, now)).not.toMatch(/^in /);
  });
});

describe('pointProgress', () => {
  const now = at(10);
  const stats = { reviews: 8, correct: 7 };

  it('shows a point in review with the gap to Mastered', () => {
    const p = pointProgress(card(), stats, now);
    expect(p.stage).toBe(2);
    expect(p.badge).toEqual({ label: 'Review', tone: 'green' });
    expect(p.head).toBe('Next review in 3 days');
    expect(p.sub).toContain('9 days apart now');
    expect(p.accuracy).toEqual({ pct: 88, correct: 7, reviews: 8 });
    expect(p.recall).toBeGreaterThan(0);
  });

  it('marks a due point', () => {
    const p = pointProgress(card({ due: now - HOUR }), stats, now);
    expect(p.dueNow).toBe(true);
    expect(p.badge.label).toBe('Due now');
    expect(p.head).toBe('Ready to review');
  });

  it('marks a mastered point once reviews are three weeks apart', () => {
    const p = pointProgress(card({ scheduled_days: 30, due: at(10) + 30 * DAY }), stats, now);
    expect(p.stage).toBe(3);
    expect(p.badge.label).toBe('Mastered');
  });

  it('puts learning and relearning on the Learning stage', () => {
    expect(pointProgress(card({ state: State.Learning }), stats, now).stage).toBe(1);
    expect(pointProgress(card({ state: State.Relearning }), stats, now).stage).toBe(1);
  });

  it('says a paused point is out of reviews, and a skipped one too', () => {
    const paused = pointProgress(card({ suspended: 1, due: now - DAY }), stats, now);
    expect(paused.paused).toBe(true);
    expect(paused.dueNow).toBe(false);
    expect(paused.badge.label).toBe('Paused');
    expect(paused.head).toBe('Not in your reviews');
    expect(pointProgress(card({ suspended: 1, learned_at: 0 }), stats, now).badge.label).toBe('Skipped');
  });

  it('has no recall or accuracy before any review', () => {
    const p = pointProgress(card({ state: State.New, last_review: null }), { reviews: 0, correct: 0 }, now);
    expect(p.stage).toBe(0);
    expect(p.recall).toBeNull();
    expect(p.accuracy).toBeNull();
  });
});

describe('targetSpan', () => {
  it("finds the point's grammar in a learner's sentence", () => {
    const s = '仕事が終わったら、映画を見に行きます。';
    const span = targetSpan('n4-tara', s);
    expect(span).not.toBeNull();
    expect(s.slice(span![0], span![1])).toBe('たら');
  });

  it('is null when the grammar is missing', () => {
    expect(targetSpan('n4-tara', '映画を見に行きます。')).toBeNull();
  });
});
