import { startOfNextLocalDay } from '../stats/dates';
import { isMastered, State, type StoredCard } from './scheduler';

/** The four stages a grammar point moves through, as shown on its page. */
export const STAGES = ['New', 'Learning', 'Review', 'Mastered'] as const;

export type BadgeTone = 'neutral' | 'accent' | 'green' | 'blue' | 'gold';

export interface PointProgress {
  /** Index into STAGES. */
  stage: number;
  badge: { label: string; tone: BadgeTone };
  /** The one line that says where the point stands, e.g. "Next review in 3 days". */
  head: string;
  /** In today's reviews (the same set as the Line's due dots and the review button). */
  dueNow: boolean;
  paused: boolean;
}

const DAY = 24 * 60 * 60 * 1000;

/** "in 25 min", "in 5 h", "in 3 days", or a date ("Jan 14") further out. */
export function nextReviewIn(due: number, now: number): string {
  const diff = due - now;
  const mins = Math.max(1, Math.round(diff / 60000));
  if (mins < 60) return `in ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `in ${hours} h`;
  const days = Math.round(diff / DAY);
  if (days < 7) return `in ${days} ${days === 1 ? 'day' : 'days'}`;
  const d = new Date(due);
  // The year only when it isn't this one.
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', ...(d.getFullYear() !== new Date(now).getFullYear() ? { year: 'numeric' as const } : null) });
}

function stageOf(card: Pick<StoredCard, 'state' | 'scheduled_days'>): number {
  if (isMastered(card)) return 3;
  if (card.state === State.Review) return 2;
  if (card.state === State.New) return 0;
  return 1;
}

/**
 * Everything the grammar page's progress card shows, from the point's card. `dueToday` says
 * whether the point is in today's reviews (`todaysReviews`, due before the next 4 AM), so the page
 * agrees with the Line's due dot and its own review button.
 */
export function pointProgress(card: StoredCard, now: number, dueToday: boolean): PointProgress {
  const stage = stageOf(card);
  const paused = !!card.suspended;
  const dueNow = !paused && dueToday;
  const base = { stage, dueNow, paused };

  if (paused) return { ...base, badge: { label: card.learned_at === 0 ? 'Skipped' : 'Paused', tone: 'neutral' }, head: 'Not in your reviews' };
  if (dueNow) return { ...base, badge: { label: 'Due now', tone: 'blue' }, head: 'Ready to review' };
  // Due before the next 4 AM but not in today's set (learned today, or past the daily maximum): it comes tomorrow.
  const head = card.due < startOfNextLocalDay(now) ? 'Next review tomorrow' : `Next review ${nextReviewIn(card.due, now)}`;
  if (stage === 3) return { ...base, badge: { label: 'Mastered', tone: 'gold' }, head };
  if (stage === 2) return { ...base, badge: { label: 'Review', tone: 'green' }, head };
  return { ...base, badge: { label: STAGES[stage], tone: 'accent' }, head };
}
