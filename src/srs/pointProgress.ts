import { isMastered, retrievability, State, type StoredCard } from './scheduler';

/** The four stages a grammar point moves through, as shown on its page. */
export const STAGES = ['New', 'Learning', 'Review', 'Mastered'] as const;

export type BadgeTone = 'neutral' | 'accent' | 'green' | 'blue' | 'gold';

export interface PointProgress {
  /** Index into STAGES. */
  stage: number;
  badge: { label: string; tone: BadgeTone };
  /** The one line that says where the point stands, e.g. "Next review in 3 days". */
  head: string;
  /** What it means, or what moves it on. */
  sub: string;
  dueNow: boolean;
  paused: boolean;
  /** Recall right now, 0-100, or null before the first review. */
  recall: number | null;
  /** Share of reviews answered right, or null with no reviews yet. */
  accuracy: { pct: number; correct: number; reviews: number } | null;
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

/** Everything the grammar page's progress card shows, from the point's card and its review counts. */
export function pointProgress(card: StoredCard, stats: { reviews: number; correct: number } | null, now: number): PointProgress {
  const stage = stageOf(card);
  const paused = !!card.suspended;
  const dueNow = !paused && card.due <= now;
  const recall = card.last_review ? Math.round(retrievability(card, now) * 100) : null;
  const accuracy = stats && stats.reviews > 0 ? { pct: Math.round((stats.correct / stats.reviews) * 100), correct: stats.correct, reviews: stats.reviews } : null;
  const base = { stage, dueNow, paused, recall, accuracy };

  if (paused) {
    const skipped = card.learned_at === 0;
    return {
      ...base,
      badge: { label: skipped ? 'Skipped' : 'Paused', tone: 'neutral' },
      head: 'Not in your reviews',
      sub: skipped ? 'You marked this one as known. It won’t come up until you add it back.' : 'It won’t come up until you add it back.',
    };
  }
  if (dueNow) {
    return { ...base, badge: { label: 'Due now', tone: 'blue' }, head: 'Ready to review', sub: 'It’s in today’s reviews.' };
  }
  const head = `Next review ${nextReviewIn(card.due, now)}`;
  if (stage === 3) return { ...base, badge: { label: 'Mastered', tone: 'gold' }, head, sub: 'You know this one. Reviews keep it fresh.' };
  if (stage === 2) {
    const apart = Math.max(1, Math.round(card.scheduled_days));
    return {
      ...base,
      badge: { label: 'Review', tone: 'green' },
      head,
      sub: `Mastered once your reviews are 3 weeks apart. They’re ${apart} ${apart === 1 ? 'day' : 'days'} apart now.`,
    };
  }
  return { ...base, badge: { label: STAGES[stage], tone: 'accent' }, head, sub: 'Get it right in a few more reviews and it moves to Review.' };
}
