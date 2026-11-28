import { LEVELS, type GrammarPoint, type JlptLevel } from '../content/types';

/** The invitation card appears after this many finished lessons. */
export const INVITE_AFTER_LESSONS = 3;
/** At most this many "Report a wrong result" entries are kept (oldest dropped). */
export const MAX_REPORTS = 200;

/** Lessons finished so far: a lesson's points share one learned_at, so count distinct ones (0 means skipped). */
export function lessonsFinished(cards: readonly { learned_at: number }[]): number {
  return new Set(cards.filter((c) => c.learned_at > 0).map((c) => c.learned_at)).size;
}

/** Whether "Lesson complete!" shows the one-time "New: practise writing sentences (beta)" card. */
export function shouldInvite(o: { available: boolean; enabled: boolean; dismissed: boolean; lessons: number }): boolean {
  return o.available && !o.enabled && !o.dismissed && o.lessons >= INVITE_AFTER_LESSONS;
}

export interface GraderReport {
  pointId: string;
  sentence: string;
  /** The model's probability; null when the prechecks decided. */
  p: number | null;
  errorType: string | null;
  modelVersion: string;
  at: number;
}

/** Add a report to the stored list, keeping the newest MAX_REPORTS. Ignores a malformed stored value. */
export function addReport(stored: unknown, r: GraderReport): GraderReport[] {
  const list = Array.isArray(stored) ? (stored as GraderReport[]) : [];
  return [...list, r].slice(-MAX_REPORTS);
}

/** Per level: learned points, and how many of those have a correct sentence. */
export function sentenceCountsByLevel(
  points: readonly GrammarPoint[],
  learnedIds: ReadonlySet<string>,
  doneIds: ReadonlySet<string>,
): { level: JlptLevel; learned: number; done: number }[] {
  return LEVELS.map((level) => {
    let learned = 0;
    let done = 0;
    for (const p of points) {
      if (p.level !== level || !learnedIds.has(p.id)) continue;
      learned++;
      if (doneIds.has(p.id)) done++;
    }
    return { level, learned, done };
  });
}

/** "just now", "5 minutes ago", "3 hours ago", "yesterday", "4 days ago" (by calendar day). */
export function timeAgo(t: number, now: number): string {
  const min = Math.floor((now - t) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} minute${min === 1 ? '' : 's'} ago`;
  const d0 = new Date(t);
  const d1 = new Date(now);
  const days = Math.round((+new Date(d1.getFullYear(), d1.getMonth(), d1.getDate()) - +new Date(d0.getFullYear(), d0.getMonth(), d0.getDate())) / 86_400_000);
  if (days === 0) {
    const h = Math.floor(min / 60);
    return `${h} hour${h === 1 ? '' : 's'} ago`;
  }
  return days === 1 ? 'yesterday' : `${days} days ago`;
}
