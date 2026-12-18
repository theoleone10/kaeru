import { APP_STORE_URL } from './milestones';

/**
 * When to show Apple's "Enjoying Kaeru?" rating sheet: at the end of a good review session, by
 * someone who has kept coming back, and not again for months. iOS also limits the sheet to three
 * times a year and may show nothing, so this only decides when it's worth asking.
 */
export const RATING_MIN_REVIEWED = 10;
export const RATING_MIN_ACCURACY = 0.8;
export const RATING_MIN_STREAK = 3;
export const RATING_GAP_DAYS = 120;

/** `meta` key (device only, not backed up) holding when the sheet was last asked for. */
export const META_RATING_ASKED = 'ratingAskedAt';

const DAY_MS = 24 * 60 * 60 * 1000;

export function shouldAskForRating(s: {
  reviewed: number;
  correct: number;
  streakDays: number;
  lastAskedAt: number | null;
  now: number;
}): boolean {
  if (s.reviewed < RATING_MIN_REVIEWED) return false;
  if (s.correct / s.reviewed < RATING_MIN_ACCURACY) return false;
  if (s.streakDays < RATING_MIN_STREAK) return false;
  if (s.lastAskedAt !== null && s.now - s.lastAskedAt < RATING_GAP_DAYS * DAY_MS) return false;
  return true;
}

/** The App Store page opened straight on "Write a Review", for the Rate Kaeru row. */
export const WRITE_REVIEW_URL = `${APP_STORE_URL}?action=write-review`;

/** What "Tell a friend" shares. */
export const TELL_A_FRIEND_MESSAGE = `I'm learning Japanese grammar with Kaeru, a free app that teaches all of the JLPT from N5 to N1: ${APP_STORE_URL}`;
