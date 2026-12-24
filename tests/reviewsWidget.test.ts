import { newCard, State, type StoredCard } from '@/srs/scheduler';
import { dayKey, previousDay, startOfNextLocalDay } from '@/stats/dates';
import { reviewsWidgetTimeline, WIDGET_DAYS_AHEAD, widgetEntryTimes, widgetMoment, widgetWeek } from '@/widget/reviewsWidgetData';

const NOW = +new Date(2026, 2, 7, 15); // a Saturday afternoon, the day before US clocks change
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function card(id: string, due: number, lastReview = NOW - 10 * DAY): StoredCard {
  return { ...newCard(id, 'N5', NOW - 30 * DAY), due, state: State.Review, last_review: lastReview };
}

const at = (day: number, hour: number) => +new Date(2026, 2, day, hour);

describe('widgetEntryTimes', () => {
  it('is now, then 6 PM, 9 PM and 4 AM (the new day) for each coming day', () => {
    const times = widgetEntryTimes(NOW);
    expect(times).toHaveLength(1 + 3 * WIDGET_DAYS_AHEAD);
    expect(times[0]).toBe(NOW);
    // Saturday 7 at 3 PM, then through the US clock change on Sunday 8.
    expect(times.slice(1)).toEqual([at(7, 18), at(7, 21), at(8, 4), at(8, 18), at(8, 21), at(9, 4), at(9, 18), at(9, 21), at(10, 4)]);
    for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1]);
  });

  it("skips today's evening times once they've passed", () => {
    const late = at(7, 22);
    expect(widgetEntryTimes(late, 1)).toEqual([late, startOfNextLocalDay(late)]);
  });
});

describe('widgetMoment', () => {
  it('is happy with reviews in the day and watches the clock in the evening', () => {
    expect(widgetMoment({ t: at(7, 10), reviews: 4, streak: 3, goalMetToday: false })).toEqual({ state: 'due', mood: 'happy' });
    expect(widgetMoment({ t: at(7, 19), reviews: 4, streak: 3, goalMetToday: false })).toEqual({ state: 'due', mood: 'think' });
  });

  it('worries about the streak after 9 PM until a goal is met', () => {
    expect(widgetMoment({ t: at(7, 21), reviews: 4, streak: 3, goalMetToday: false })).toEqual({ state: 'risk', mood: 'sad' });
    expect(widgetMoment({ t: at(7, 22), reviews: 0, streak: 3, goalMetToday: false })).toEqual({ state: 'risk', mood: 'sad' });
    // Until 4 AM it's still the same night.
    expect(widgetMoment({ t: at(8, 2), reviews: 0, streak: 3, goalMetToday: false })).toEqual({ state: 'risk', mood: 'sad' });
    expect(widgetMoment({ t: at(7, 22), reviews: 4, streak: 0, goalMetToday: false })).toEqual({ state: 'due', mood: 'think' });
    expect(widgetMoment({ t: at(7, 22), reviews: 4, streak: 3, goalMetToday: true })).toEqual({ state: 'due', mood: 'think' });
  });

  it('cheers when the day is done and sleeps after 9 PM', () => {
    expect(widgetMoment({ t: at(7, 12), reviews: 0, streak: 3, goalMetToday: true })).toEqual({ state: 'done', mood: 'cheer' });
    expect(widgetMoment({ t: at(7, 23), reviews: 0, streak: 3, goalMetToday: true })).toEqual({ state: 'done', mood: 'sleep' });
  });

  it('suggests a lesson when nothing is due and the goal is open', () => {
    expect(widgetMoment({ t: at(7, 12), reviews: 0, streak: 0, goalMetToday: false })).toEqual({ state: 'clear', mood: 'happy' });
  });
});

describe('widgetWeek', () => {
  it('lists the last seven days, today last', () => {
    const goals = new Set([dayKey(at(7, 9)), dayKey(at(5, 9))]);
    expect(widgetWeek(goals, NOW)).toEqual([
      { letter: 'S', met: false },
      { letter: 'M', met: false },
      { letter: 'T', met: false },
      { letter: 'W', met: false },
      { letter: 'T', met: true },
      { letter: 'F', met: false },
      { letter: 'S', met: true },
    ]);
  });
});

describe('reviewsWidgetTimeline', () => {
  const tomorrow = startOfNextLocalDay(NOW);
  const cards = [card('overdue', NOW - DAY), card('tonight', NOW + 5 * HOUR), card('tomorrow', tomorrow + 9 * HOUR), card('later', NOW + 10 * DAY)];

  it("counts today's set now and the next day's set from midnight on", () => {
    const entries = reviewsWidgetTimeline({ now: NOW, cards, maxPerDay: 100, goalDays: [], daysAhead: 1 });
    expect(entries.map((e) => e.props.reviews)).toEqual([2, 2, 2, 3]);
    expect(entries[0].date.getTime()).toBe(NOW);
  });

  it('keeps to the daily maximum', () => {
    const many = Array.from({ length: 30 }, (_, i) => card(`c${i}`, NOW - HOUR));
    const entries = reviewsWidgetTimeline({ now: NOW, cards: many, maxPerDay: 20, goalDays: [] });
    expect(entries[0].props.reviews).toBe(20);
  });

  it("doesn't count what was already reviewed today", () => {
    const done = card('done', tomorrow + 2 * DAY, NOW - HOUR);
    const entries = reviewsWidgetTimeline({ now: NOW, cards: [done, card('left', NOW - DAY)], maxPerDay: 100, goalDays: [] });
    expect(entries[0].props).toMatchObject({ reviews: 1, done: 1 });
  });

  it('carries the streak while today counts, and lets it lapse after a day without a goal', () => {
    const goalDays = [dayKey(previousDay(previousDay(NOW))), dayKey(previousDay(NOW)), dayKey(NOW)];
    const entries = reviewsWidgetTimeline({ now: NOW, cards: [], maxPerDay: 100, goalDays }).filter((e) => e.date.getHours() === 4 || e.date.getTime() === NOW);
    expect(entries.map((e) => [e.props.streak, e.props.goalMetToday])).toEqual([
      [3, true],
      [3, false], // tomorrow: still alive until the day ends
      [0, false],
      [0, false],
    ]);
  });

  it("changes the frog through the day and sends each mood's picture", () => {
    const goalDays = [dayKey(previousDay(NOW))];
    const entries = reviewsWidgetTimeline({ now: NOW, cards, maxPerDay: 100, goalDays, daysAhead: 1, frogUrl: (mood) => `file:///frogs/${mood}.png` });
    expect(entries.map((e) => [e.props.state, e.props.mood])).toEqual([
      ['due', 'happy'],
      ['due', 'think'],
      ['risk', 'sad'],
      ['due', 'happy'], // at 4 AM the streak has lapsed, so there's nothing at risk
    ]);
    expect(entries[2].props.frog).toBe('file:///frogs/sad.png');
    expect(entries[0].props.week).toHaveLength(7);
  });

  it('leaves the picture out until the pictures are ready', () => {
    const [entry] = reviewsWidgetTimeline({ now: NOW, cards, maxPerDay: 100, goalDays: [], daysAhead: 1, frogUrl: () => undefined });
    expect(entry.props).not.toHaveProperty('frog');
  });
});
