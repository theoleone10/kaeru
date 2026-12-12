import { targetSpan } from '@/sentence/precheck';
import { nextReviewIn, pointProgress } from '@/srs/pointProgress';
import { todaysReviews } from '@/srs/queue';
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
  // As the grammar page does it: due today means in today's reviews, like the Line's due dot.
  const progress = (c: StoredCard, t: number) => pointProgress(c, t, todaysReviews([c], t, { maxPerDay: 100 }).queue.length > 0);

  it('shows a point in review with its next review', () => {
    const p = progress(card(), now);
    expect(p.stage).toBe(2);
    expect(p.badge).toEqual({ label: 'Review', tone: 'green' });
    expect(p.head).toBe('Next review in 3 days');
  });

  it('marks a due point', () => {
    const p = progress(card({ due: now - HOUR }), now);
    expect(p.dueNow).toBe(true);
    expect(p.badge.label).toBe('Due now');
    expect(p.head).toBe('Ready to review');
  });

  it('marks a point due later today as due, like the Line and the review button', () => {
    const p = progress(card({ due: now + 11 * HOUR }), now);
    expect(p.dueNow).toBe(true);
    expect(p.head).toBe('Ready to review');
  });

  it('says a point learned today comes up tomorrow, even when its card is due', () => {
    const p = progress(card({ state: State.Learning, learned_at: now - HOUR, due: now - 1 }), now);
    expect(p.dueNow).toBe(false);
    expect(p.head).toBe('Next review tomorrow');
  });

  it('marks a mastered point once reviews are three weeks apart', () => {
    const p = progress(card({ scheduled_days: 30, due: at(10) + 30 * DAY }), now);
    expect(p.stage).toBe(3);
    expect(p.badge.label).toBe('Mastered');
  });

  it('puts learning and relearning on the Learning stage', () => {
    expect(progress(card({ state: State.Learning }), now).stage).toBe(1);
    expect(progress(card({ state: State.Relearning }), now).stage).toBe(1);
  });

  it('says a paused point is out of reviews, and a skipped one too', () => {
    const paused = progress(card({ suspended: 1, due: now - DAY }), now);
    expect(paused.paused).toBe(true);
    expect(paused.dueNow).toBe(false);
    expect(paused.badge.label).toBe('Paused');
    expect(paused.head).toBe('Not in your reviews');
    expect(progress(card({ suspended: 1, learned_at: 0 }), now).badge.label).toBe('Skipped');
  });

  it('puts a point with no reviews on the New stage', () => {
    expect(progress(card({ state: State.New, last_review: null }), now).stage).toBe(0);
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
