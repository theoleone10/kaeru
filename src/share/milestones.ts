import { LEVELS, type GrammarPoint, type JlptLevel } from '../content/types';
import { STREAK_MILESTONES } from '../notifications/planner';
import type { StoredCard } from '../srs/scheduler';
import { levelProgress, type LevelProgress } from '../stats/levelProgress';

/** Kaeru on the App Store (the id in eas.json), added to every shared card's message. */
export const APP_STORE_URL = 'https://apps.apple.com/app/id6821724249';

/** Something worth a share card: the last point of a JLPT level learned, or a streak milestone. */
export type ShareMoment = { kind: 'level'; level: JlptLevel } | { kind: 'streak'; days: number };

/** JLPT levels whose every grammar point has been learned (has a card), in N5 → N1 order. */
export function completedLevels(points: readonly GrammarPoint[], cards: readonly StoredCard[]): JlptLevel[] {
  const learned = new Set(cards.map((c) => c.grammar_id));
  return LEVELS.filter((level) => {
    const inLevel = points.filter((p) => p.level === level);
    return inLevel.length > 0 && inLevel.every((p) => learned.has(p.id));
  });
}

/** Levels finished between two snapshots (e.g. before and after a lesson's quiz), hardest last. */
export function newlyCompleted(before: readonly JlptLevel[], after: readonly JlptLevel[]): JlptLevel[] {
  return after.filter((l) => !before.includes(l));
}

/** Today counts for the streak and its length is a milestone (3, 7, 14, 30 … days). */
export function streakMilestone(streak: { days: number; goalMetToday: boolean }): number | null {
  return streak.goalMetToday && STREAK_MILESTONES.includes(streak.days) ? streak.days : null;
}

/**
 * The moment to offer at the end of a session: a level finished in it wins over a streak
 * milestone (a level only happens once; the streak card can be shared from the day's popup).
 */
export function shareMomentFor(finishedLevels: readonly JlptLevel[], streak: { days: number; goalMetToday: boolean }): ShareMoment | null {
  if (finishedLevels.length > 0) return { kind: 'level', level: finishedLevels[finishedLevels.length - 1] };
  const days = streakMilestone(streak);
  return days === null ? null : { kind: 'streak', days };
}

export interface ShareLine extends LevelProgress {
  /** 0–1 share of the level's points learned. */
  fraction: number;
  complete: boolean;
  /** Where the frog stands: the first level that isn't complete (or N1 once all are). */
  here: boolean;
}

export interface ShareCardContent {
  /** Small line above the headline, in Japanese. */
  kicker: string;
  headline: string;
  subline: string;
  /** The five JLPT lines with how far along each one is. */
  lines: ShareLine[];
  learnedTotal: number;
  pointsTotal: number;
  /** Text that goes with the image in the share sheet. */
  message: string;
}

export function shareLines(points: readonly GrammarPoint[], cards: readonly StoredCard[]): ShareLine[] {
  const progress = levelProgress(points, cards);
  const firstOpen = progress.findIndex((p) => p.total > 0 && p.learned < p.total);
  const hereIndex = firstOpen === -1 ? progress.length - 1 : firstOpen;
  return progress.map((p, i) => ({
    ...p,
    fraction: p.total === 0 ? 0 : p.learned / p.total,
    complete: p.total > 0 && p.learned >= p.total,
    here: i === hereIndex,
  }));
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Words and numbers for the share card. */
export function shareCardContent(moment: ShareMoment, points: readonly GrammarPoint[], cards: readonly StoredCard[]): ShareCardContent {
  const lines = shareLines(points, cards);
  const learnedTotal = lines.reduce((s, l) => s + l.learned, 0);
  const pointsTotal = lines.reduce((s, l) => s + l.total, 0);
  if (moment.kind === 'level') {
    const line = lines.find((l) => l.level === moment.level);
    const count = line?.total ?? 0;
    return {
      kicker: `${moment.level} 完走！`,
      headline: `JLPT ${moment.level} grammar complete`,
      subline: `Every ${moment.level} grammar point learned: ${plural(count, 'point')}.`,
      lines,
      learnedTotal,
      pointsTotal,
      message: `I just finished all ${count} JLPT ${moment.level} grammar points in Kaeru 🐸 ${APP_STORE_URL}`,
    };
  }
  return {
    kicker: `${moment.days}日連続！`,
    headline: `${moment.days}-day streak`,
    subline: `Japanese grammar ${plural(moment.days, 'day')} in a row.`,
    lines,
    learnedTotal,
    pointsTotal,
    message: `${moment.days} days in a row of Japanese grammar with Kaeru 🐸 ${APP_STORE_URL}`,
  };
}
