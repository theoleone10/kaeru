import { newCard, State, type StoredCard } from '@/srs/scheduler';
import { dayKey, previousDay, startOfNextLocalDay } from '@/stats/dates';
import { reviewsWidgetTimeline, WIDGET_DAYS_AHEAD, widgetEntryTimes } from '@/widget/reviewsWidgetData';

const NOW = +new Date(2026, 2, 7, 15); // a Saturday afternoon, the day before US clocks change
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function card(id: string, due: number, lastReview = NOW - 10 * DAY): StoredCard {
  return { ...newCard(id, 'N5', NOW - 30 * DAY), due, state: State.Review, last_review: lastReview };
}

describe('widgetEntryTimes', () => {
  it('is now, then each of the next local midnights', () => {
    const times = widgetEntryTimes(NOW);
    expect(times).toHaveLength(WIDGET_DAYS_AHEAD + 1);
    expect(times[0]).toBe(NOW);
    for (let i = 1; i < times.length; i++) {
      expect(times[i]).toBe(startOfNextLocalDay(times[i - 1]));
      const d = new Date(times[i]);
      expect([d.getHours(), d.getMinutes()]).toEqual([0, 0]);
    }
  });
});

describe('reviewsWidgetTimeline', () => {
  const tomorrow = startOfNextLocalDay(NOW);
  const cards = [card('overdue', NOW - DAY), card('tonight', NOW + 5 * HOUR), card('tomorrow', tomorrow + 9 * HOUR), card('later', NOW + 10 * DAY)];

  it("counts today's set now and the next day's set from midnight on", () => {
    const entries = reviewsWidgetTimeline({ now: NOW, cards, maxPerDay: 100, goalDays: [], flashcardsAt: [4, 6, 0, 0] });
    expect(entries.map((e) => e.props.reviews)).toEqual([2, 3, 3, 3]);
    expect(entries.map((e) => e.props.flashcards)).toEqual([4, 6, 0, 0]);
    expect(entries[0].date.getTime()).toBe(NOW);
  });

  it('keeps to the daily maximum', () => {
    const many = Array.from({ length: 30 }, (_, i) => card(`c${i}`, NOW - HOUR));
    const entries = reviewsWidgetTimeline({ now: NOW, cards: many, maxPerDay: 20, goalDays: [], flashcardsAt: [] });
    expect(entries[0].props.reviews).toBe(20);
    expect(entries[0].props.flashcards).toBe(0);
  });

  it("doesn't count what was already reviewed today", () => {
    const done = card('done', tomorrow + 2 * DAY, NOW - HOUR);
    const entries = reviewsWidgetTimeline({ now: NOW, cards: [done, card('left', NOW - DAY)], maxPerDay: 100, goalDays: [], flashcardsAt: [] });
    expect(entries[0].props.reviews).toBe(1);
  });

  it('carries the streak while today counts, and lets it lapse after a day without a goal', () => {
    const goalDays = [dayKey(previousDay(previousDay(NOW))), dayKey(previousDay(NOW)), dayKey(NOW)];
    const entries = reviewsWidgetTimeline({ now: NOW, cards: [], maxPerDay: 100, goalDays, flashcardsAt: [] });
    expect(entries.map((e) => [e.props.streak, e.props.goalMetToday])).toEqual([
      [3, true],
      [3, false], // tomorrow: still alive until the day ends
      [0, false],
      [0, false],
    ]);
  });
});
