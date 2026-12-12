import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { ALL_DECKS, learnMoreEverywhere } from '../anki/repo';
import { curriculum, getPoint } from '../content/loader';
import type { GrammarPoint } from '../content/types';
import { KANA_LESSONS, type KanaLesson } from '../kana/data';
import { passedKanaLessons } from '../kana/repo';
import { lessonsLearnedToday } from '../srs/lessons';
import { startOfLocalDay } from '../stats/dates';
import { useApp } from '../state/AppProvider';
import type { Palette } from '../theme/colors';
import { cardsGo, EXTRA_CARDS, lineGo, nextCard, type GoAction, type GoKind, type GoState, type NextCard } from './goAction';
import { useToday, type Today } from './useToday';

/**
 * Each kind of Go has its colour: indigo to learn, amber to review, rose for cards, blue for the timer.
 * `text` is what reads on `face`: white, except dark brown on amber.
 */
export function goColor(colors: Palette, kind: GoKind): { face: string; soft: string; ink: string; text: string } {
  switch (kind) {
    case 'kana':
    case 'learn':
    case 'more':
      return { face: colors.accent, soft: colors.accentSoft, ink: colors.accentInk, text: colors.accentText };
    case 'review':
      return { face: colors.review, soft: colors.reviewSoft, ink: colors.reviewInk, text: colors.reviewText };
    case 'cards':
    case 'extraCards':
    case 'addDeck':
      return { face: colors.cards, soft: colors.cardsSoft, ink: colors.cardsInk, text: '#FFFFFF' };
    case 'time':
      return { face: colors.blue, soft: colors.blueSoft, ink: colors.blueText, text: '#FFFFFF' };
  }
}

/** Event handlers read the time through this (keeps Date.now() out of render for the compiler lint). */
const clock = () => Date.now();


export interface Go {
  today: Today;
  /** The next grammar stop, and the next kana lesson while the kana course is on. */
  nextStop: GrammarPoint | null;
  kanaNext: KanaLesson | null;
  line: GoAction;
  cards: GoAction;
  card: NextCard;
  /**
   * Today's state has loaded (and the kana course's, while it's on). Until then Go doesn't know
   * the next thing yet: it shows as waiting and does nothing.
   */
  ready: boolean;
  /** Do what a Go action says. `addDeck` is handled by the Cards screen (its add sheet). */
  run: (action: GoAction) => void;
}

/** Everything the Go button and the next-stop card need, worked out from today's state. */
export function useGo(): Go {
  const db = useSQLiteContext();
  const { cards, settings } = useApp();
  const today = useToday();
  // Each passed kana lesson, with when it was passed.
  const [passed, setPassed] = useState<Map<string, number> | null>(null);
  const { studyKana } = settings;
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      if (studyKana) {
        passedKanaLessons(db)
          .then((p) => alive && setPassed(p))
          .catch(() => undefined);
      }
      return () => {
        alive = false;
      };
    }, [db, studyKana]),
  );

  const learned = new Set(cards.map((c) => c.grammar_id));
  const nextStop = curriculum.find((p) => !learned.has(p.id)) ?? null;
  const kanaNext = studyKana && passed ? (KANA_LESSONS.find((l) => !passed.has(l.id)) ?? null) : null;
  const learnStep = today.plan.steps.find((s) => s.id === 'learn');
  const dayStart = startOfLocalDay(today.now);
  const kanaToday = !!passed && [...passed.values()].some((at) => at >= dayStart);
  const ready = today.loaded && (!studyKana || passed !== null);

  // The stop learned most recently today, for "〜ながら learned · next, reviews".
  const newest = cards.reduce<(typeof cards)[number] | null>((best, c) => (c.learned_at > (best?.learned_at ?? 0) ? c : best), null);
  const learnedTodayTitle = newest && lessonsLearnedToday([newest.learned_at], today.now) > 0 ? (getPoint(newest.grammar_id)?.title ?? null) : null;

  const state: GoState = {
    kanaNext: kanaNext ? { title: kanaNext.title } : null,
    kanaToday,
    nextStop: nextStop ? { title: nextStop.title } : null,
    learnToday: !!learnStep && !learnStep.done,
    grammarDue: today.grammarDue,
    cardsDue: today.cardsDue,
    cardsNewLeft: today.cardsNewLeft,
    decks: today.decks,
  };

  const kanaId = kanaNext?.id;
  // An action that's still running (adding extra cards): a second tap meanwhile is ignored.
  const busy = useRef(false);
  const run = (action: GoAction) => {
      if (!ready || busy.current) return;
      switch (action.kind) {
        case 'kana':
          if (kanaId) router.push({ pathname: '/kana/[lesson]', params: { lesson: kanaId } });
          break;
        case 'learn':
          router.push('/lessons');
          break;
        case 'more':
          router.push({ pathname: '/lessons', params: { extra: '1' } });
          break;
        case 'review':
          router.push('/review');
          break;
        case 'cards':
          router.push({ pathname: '/anki/[deck]', params: { deck: ALL_DECKS } });
          break;
        case 'extraCards':
          // Let 10 more new cards in for today, then study them like any other day's cards.
          busy.current = true;
          learnMoreEverywhere(db, EXTRA_CARDS, clock(), { newPerDay: settings.ankiNewPerDay, reviewsPerDay: settings.ankiMaxReviewsPerDay })
            .then(() => router.push({ pathname: '/anki/[deck]', params: { deck: ALL_DECKS } }))
            .catch((e) => console.warn('Could not add extra cards', e))
            .finally(() => {
              busy.current = false;
            });
          break;
        case 'addDeck':
          router.navigate({ pathname: '/decks', params: { add: String(clock()) } });
          break;
        case 'time':
          router.push('/timer');
          break;
      }
  };

  return { today, nextStop, kanaNext, line: lineGo(state), cards: cardsGo(state), card: nextCard({ ...state, learnedTodayTitle }), ready, run };
}
