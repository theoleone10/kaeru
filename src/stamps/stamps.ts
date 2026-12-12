import { stationOf, unitsFor, type Station } from '../content/units';
import type { JlptLevel } from '../content/types';
import { QUIZ_ANSWER } from '../srs/quiz';
import { cardBeforeLog, isMastered, type StoredCard, type StoredLog } from '../srs/scheduler';

/**
 * The station stamp book. Every stop you learn gets a stamp. Nothing here is stored: a stamp is
 * read straight from the stop's card, so backups and sync carry it already.
 *
 * - ahead: not learned yet (an empty dashed circle).
 * - fading: learned and due for review. One review makes it bright again.
 * - gold: mastered (the same rule as the grammar page's Mastered badge) and not due.
 * - stamped: any other learned stop, including stops skipped as already known.
 */
export type StampState = 'ahead' | 'stamped' | 'gold' | 'fading';

export function stampState(card: StoredCard | undefined, now: number): StampState {
  if (!card) return 'ahead';
  // Skipped and paused stops are out of reviews, so they never fade.
  if (!card.suspended && card.due <= now) return 'fading';
  if (isMastered(card)) return 'gold';
  return 'stamped';
}

export interface StampEntry {
  station: Station;
  state: StampState;
  /** When the stop was learned (its stamp date); null when skipped as known or not learned. */
  stampedAt: number | null;
}

export interface StampUnit {
  number: number;
  entries: StampEntry[];
}

export interface StampBook {
  level: JlptLevel;
  units: StampUnit[];
  total: number;
  stamped: number;
  gold: number;
  fading: number;
  /** Every stop on the line is stamped: the line's own stamp is earned. */
  complete: boolean;
}

export function stampBook(level: JlptLevel, cardsById: ReadonlyMap<string, StoredCard>, now: number): StampBook {
  let total = 0;
  let stamped = 0;
  let gold = 0;
  let fading = 0;
  const units = unitsFor(level).map((u) => ({
    number: u.number,
    entries: u.stations.map((station) => {
      const card = cardsById.get(station.point.id);
      const state = stampState(card, now);
      total++;
      if (state !== 'ahead') stamped++;
      if (state === 'gold') gold++;
      if (state === 'fading') fading++;
      return { station, state, stampedAt: card && card.learned_at > 0 ? card.learned_at : null };
    }),
  }));
  return { level, units, total, stamped, gold, fading, complete: total > 0 && stamped === total };
}

/** How many stamps are fading right now, across every line. */
export function fadingCount(cards: readonly StoredCard[], now: number): number {
  return cards.filter((c) => stampState(c, now) === 'fading').length;
}

/** The newest stamps first, for the stamp book card on You. */
export function recentStamps(cards: readonly StoredCard[], now: number, count = 4): StampEntry[] {
  return cards
    .filter((c) => c.learned_at > 0 && stationOf(c.grammar_id))
    .sort((a, b) => b.learned_at - a.learned_at)
    .slice(0, count)
    .map((c) => ({ station: stationOf(c.grammar_id)!, state: stampState(c, now), stampedAt: c.learned_at }));
}

const CJK = /[\u3040-\u30ff\u3400-\u9fff]/;
const LATIN = /[A-Za-z]/;

/**
 * The short name printed in the middle of a stamp: the first form of a stop's title, without
 * notes in brackets after a space. "あまり／全然 + negative" is "あまり", and a title in English uses its
 * Japanese part where it has one ("Embedded questions (〜か)" is "〜か").
 */
export function stampTitle(title: string): string {
  const first = (t: string) => t.split(/[／/]/)[0].trim();
  const base = first(title.split(/\s+[(（]|\s\+\s/)[0]);
  if (!LATIN.test(base)) return base || title;
  const bracket = /[(（]([^)）]*)[)）]/.exec(title)?.[1];
  if (bracket && CJK.test(bracket)) return first(bracket);
  const colon = base.indexOf(':');
  return colon >= 0 ? base.slice(colon + 1).trim() : base;
}

/** The code printed on a stamp, e.g. "N5 85". */
export function stampCode(station: Pick<Station, 'number'> & { point: { level: string } }): string {
  return `${station.point.level} ${station.number}`;
}

/**
 * When a stop turned gold and how many reviews that took (not counting the lesson's quiz), from
 * its review logs (oldest first) and its card now. A log keeps the card as it was before that
 * review, so the card after review i is the one saved with review i + 1, and after the last
 * review it is the card now. Null when the stop isn't mastered or has no logs (skipped as known).
 */
export function goldSince(logs: readonly Pick<StoredLog, 'prev_card' | 'reviewed_at' | 'answer'>[], card: StoredCard): { at: number; reviews: number } | null {
  if (!isMastered(card) || logs.length === 0) return null;
  let since: number | null = null;
  for (let i = 0; i < logs.length; i++) {
    const after = i + 1 < logs.length ? cardBeforeLog(logs[i + 1]) : card;
    if (isMastered(after)) {
      if (since === null) since = i;
    } else {
      since = null;
    }
  }
  if (since === null) return null;
  const reviews = logs.slice(0, since + 1).filter((l) => l.answer !== QUIZ_ANSWER).length;
  return { at: logs[since].reviewed_at, reviews };
}
