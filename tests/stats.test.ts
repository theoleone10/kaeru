import { addForecasts, applyDailyLimit, forecast } from '@/srs/forecast';
import { availableLessonCount, lessonsLearnedToday, nextLessonBatch } from '@/srs/lessons';
import { computeStreak } from '@/stats/streak';
import { dayKey } from '@/stats/dates';
import { goalMetDayKeys } from '@/stats/goalDays';
import { levelProgress } from '@/stats/levelProgress';
import { newCard, State } from '@/srs/scheduler';
import type { GrammarPoint } from '@/content/types';

const at = (h: number, m = 0, day = 10) => +new Date(2026, 0, day, h, m);

describe('forecast', () => {
  it('buckets the next 30 days by study day (4 AM to 4 AM), with overdue in today', () => {
    const local = (day: number, h = 12) => new Date(2026, 0, day, h).getTime();
    const now = local(10, 15);
    const buckets = forecast([local(1), local(10, 9), local(10, 23), local(11, 0), local(11, 8), local(20), local(39, 23), local(40, 1), local(60)], now);
    expect(buckets).toHaveLength(30);
    expect(buckets[0]).toEqual({ start: new Date(2026, 0, 10, 4).getTime(), count: 4 }); // overdue + rest of today, midnight included
    expect(buckets[1]).toEqual({ start: new Date(2026, 0, 11, 4).getTime(), count: 1 });
    expect(buckets[10].count).toBe(1);
    expect(buckets[29]).toEqual({ start: new Date(2026, 1, 8, 4).getTime(), count: 2 }); // 1 AM on day 40 is still day 39
    expect(buckets.reduce((s, b) => s + b.count, 0)).toBe(8); // day 60 is past the window
  });
});

describe('applyDailyLimit', () => {
  const b = (...counts: number[]) => counts.map((count, i) => ({ start: i, count }));
  it('shows what is left today and rolls the rest over, a day at a time', () => {
    // 250 due today, 100 a day: 100 today, then the backlog fills the next days.
    expect(applyDailyLimit(b(250, 20, 0, 0), 100, 100).map((x) => x.count)).toEqual([100, 100, 70, 0]);
  });
  it('leaves days under the limit alone', () => {
    expect(applyDailyLimit(b(3, 5, 1), 3, 100).map((x) => x.count)).toEqual([3, 5, 1]);
  });
  it('uses what is left today after reviews done today', () => {
    expect(applyDailyLimit(b(4, 2), 1, 10).map((x) => x.count)).toEqual([1, 5]);
  });
  it('adds forecasts day by day', () => {
    expect(addForecasts(b(1, 2), b(3, 4)).map((x) => x.count)).toEqual([4, 6]);
  });
});

describe('streak', () => {
  const days = (...ts: number[]) => ts.map(dayKey);
  it('counts consecutive goal days ending today', () => {
    expect(computeStreak(days(at(9, 0, 8), at(22, 0, 9), at(8, 0, 10)), at(12))).toEqual({ days: 3, goalMetToday: true });
  });
  it('stays alive until the end of today if yesterday reached a goal', () => {
    expect(computeStreak(days(at(9, 0, 8), at(9, 0, 9)), at(12))).toEqual({ days: 2, goalMetToday: false });
  });
  it('breaks after a day without a goal', () => {
    expect(computeStreak(days(at(9, 0, 7), at(9, 0, 8)), at(12))).toEqual({ days: 0, goalMetToday: false });
    expect(computeStreak([], at(12))).toEqual({ days: 0, goalMetToday: false });
  });
});

describe('goalMetDayKeys', () => {
  const morning = +new Date(2026, 0, 10, 8);
  const evening = +new Date(2026, 0, 10, 23);
  const afterMidnight = +new Date(2026, 0, 11, 1);
  const nextDay = +new Date(2026, 0, 11, 4);

  it('returns today only when goalMet is true and loaded data is from the same study day', () => {
    expect(goalMetDayKeys(dayKey(morning), evening, true)).toEqual([dayKey(evening)]);
    expect(goalMetDayKeys(dayKey(evening), afterMidnight, true)).toEqual([dayKey(evening)]); // the day starts at 4 AM
    expect(goalMetDayKeys(dayKey(evening), nextDay, true)).toEqual([]);
    expect(goalMetDayKeys(null, nextDay, true)).toEqual([]);
    expect(goalMetDayKeys(dayKey(morning), evening, false)).toEqual([]);
  });
});

const point = (id: string, level: GrammarPoint['level'] = 'N5') => ({ id, level }) as GrammarPoint;

describe('lessons', () => {
  const curriculum = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => point(id));

  it('takes the next unlearned points in order', () => {
    const batch = nextLessonBatch(curriculum, new Set(['a', 'c']), 0, 3);
    expect(batch.map((p) => p.id)).toEqual(['b', 'd', 'e']);
  });

  it('respects the daily goal', () => {
    expect(nextLessonBatch(curriculum, new Set(), 1, 2).map((p) => p.id)).toEqual(['a']);
    expect(nextLessonBatch(curriculum, new Set(), 2, 2)).toEqual([]);
    expect(availableLessonCount(curriculum, new Set(['a']), 2, 5)).toBe(3);
  });

  it('counts lessons learned since 4 AM', () => {
    expect(lessonsLearnedToday([at(23, 0, 9), at(0, 30), at(3, 59), at(4), at(11)], at(12))).toBe(2);
    expect(lessonsLearnedToday([at(23, 0, 9), at(0, 30)], at(2))).toBe(2); // still the 9th's study day
  });
});

describe('levelProgress', () => {
  it('counts learned and mastered per level', () => {
    const points = [point('a'), point('b'), point('c'), point('x', 'N4')];
    const cards = [
      { ...newCard('a', 'N5', 0), state: State.Review, scheduled_days: 30 },
      { ...newCard('b', 'N5', 0), state: State.Review, scheduled_days: 3 },
    ];
    const p = levelProgress(points, cards);
    expect(p[0]).toEqual({ level: 'N5', total: 3, learned: 2, mastered: 1 });
    expect(p[1]).toEqual({ level: 'N4', total: 1, learned: 0, mastered: 0 });
    expect(p.map((l) => l.level)).toEqual(['N5', 'N4', 'N3', 'N2', 'N1']);
  });
});
