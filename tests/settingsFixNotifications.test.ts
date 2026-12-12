import { grammarDueTimes, planNotifications, type NotifyInput } from '@/notifications/planner';
import { newCard, State, type StoredCard } from '@/srs/scheduler';
import { startOfNextLocalDay } from '@/stats/dates';

const at = (h: number, m = 0, day = 10) => +new Date(2026, 9, day, h, m);
const NOW = at(12);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MIDNIGHT = startOfNextLocalDay(NOW);

function card(id: string, due: number, over: Partial<StoredCard> = {}): StoredCard {
  return { ...newCard(id, 'N5', NOW - 30 * DAY), due, state: State.Review, last_review: NOW - 10 * DAY, ...over };
}

describe('grammarDueTimes', () => {
  it("keeps today's set at its own times and holds the rest of today's cards to midnight", () => {
    const cards = [card('a', NOW - 3 * DAY), card('b', NOW - 2 * DAY), card('c', NOW - DAY), card('d', NOW + 2 * HOUR)];
    // Two a day: the two most overdue are today's; the others wait for tomorrow.
    expect(grammarDueTimes(cards, NOW, 2)).toEqual([NOW - 3 * DAY, NOW - 2 * DAY, MIDNIGHT, MIDNIGHT]);
    expect(grammarDueTimes(cards, NOW, 100)).toEqual(cards.map((c) => c.due));
  });

  it('leaves out suspended cards, keeps later cards, and waits on points learned today', () => {
    const cards = [card('s', NOW - DAY, { suspended: 1 }), card('later', NOW + 3 * DAY), card('new', NOW + HOUR, { learned_at: NOW - HOUR })];
    expect(grammarDueTimes(cards, NOW, 100)).toEqual([NOW + 3 * DAY, MIDNIGHT]);
  });

  it('sends no "reviews ready" today once the capped set is done', () => {
    // 2 a day, both reviewed this morning (due again in a few days); 3 more held back.
    const done = [card('a', NOW + 4 * DAY, { last_review: at(9) }), card('b', NOW + 4 * DAY, { last_review: at(9) })];
    const held = [card('c', NOW - DAY), card('d', NOW - DAY), card('e', NOW - DAY)];
    const input: NotifyInput = {
      now: NOW,
      settings: {
        enabled: true,
        kinds: { reviews: true, streak: false, plan: false, wins: false },
        quietStart: 22 * 60,
        quietEnd: 8 * 60,
        minGapHours: 4,
        dailyNewGrammar: 1,
        timeGoalMs: 0,
      },
      grammarDue: grammarDueTimes([...done, ...held], NOW, 2),
      cardDue: [],
      activity: [],
      goalDays: [],
      learnedToday: 0,
      unlearned: 100,
      timeTodayMs: 0,
      running: null,
      levelsJustFinished: [],
      lastReviewNotifiedAt: null,
      celebrated: {},
    };
    const reviews = planNotifications(input).filter((n) => n.kind === 'reviews');
    expect(reviews.every((n) => n.at >= MIDNIGHT)).toBe(true);
    // Counting every due card instead would remind this afternoon.
    const naive = planNotifications({ ...input, grammarDue: [...done, ...held].map((c) => c.due) }).filter((n) => n.kind === 'reviews');
    expect(naive.some((n) => n.at < MIDNIGHT)).toBe(true);
  });
});
