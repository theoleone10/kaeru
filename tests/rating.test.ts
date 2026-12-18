import { RATING_GAP_DAYS, shouldAskForRating, TELL_A_FRIEND_MESSAGE, WRITE_REVIEW_URL } from '@/share/rating';
import { APP_STORE_URL } from '@/share/milestones';

const NOW = +new Date(2026, 11, 18, 12);
const DAY = 24 * 60 * 60 * 1000;
const good = { reviewed: 12, correct: 11, streakDays: 5, lastAskedAt: null, now: NOW };

describe('shouldAskForRating', () => {
  it('asks after a good session by someone who keeps coming back', () => {
    expect(shouldAskForRating(good)).toBe(true);
  });

  it('waits for a long enough session', () => {
    expect(shouldAskForRating({ ...good, reviewed: 9, correct: 9 })).toBe(false);
    expect(shouldAskForRating({ ...good, reviewed: 10, correct: 10 })).toBe(true);
  });

  it('only asks when most answers were right', () => {
    expect(shouldAskForRating({ ...good, reviewed: 10, correct: 7 })).toBe(false);
    expect(shouldAskForRating({ ...good, reviewed: 10, correct: 8 })).toBe(true);
  });

  it('waits for a few days in a row', () => {
    expect(shouldAskForRating({ ...good, streakDays: 2 })).toBe(false);
    expect(shouldAskForRating({ ...good, streakDays: 3 })).toBe(true);
  });

  it('asks again only after months', () => {
    expect(shouldAskForRating({ ...good, lastAskedAt: NOW - 30 * DAY })).toBe(false);
    expect(shouldAskForRating({ ...good, lastAskedAt: NOW - (RATING_GAP_DAYS - 1) * DAY })).toBe(false);
    expect(shouldAskForRating({ ...good, lastAskedAt: NOW - RATING_GAP_DAYS * DAY })).toBe(true);
  });
});

describe('rating links', () => {
  it('opens the App Store review page and shares the store link', () => {
    expect(WRITE_REVIEW_URL).toBe(`${APP_STORE_URL}?action=write-review`);
    expect(TELL_A_FRIEND_MESSAGE).toContain(APP_STORE_URL);
  });
});
