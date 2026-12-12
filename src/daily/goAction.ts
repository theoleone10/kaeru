/**
 * What the big Go button in the tab bar does. It always names the one next thing:
 * on the Line it's grammar first (today's new stop, then its reviews), then flashcards;
 * on Cards it's flashcards. Kept free of React so it can be tested on its own.
 */

export type GoKind = 'kana' | 'learn' | 'review' | 'cards' | 'more' | 'extraCards' | 'addDeck' | 'time';

export interface GoAction {
  kind: GoKind;
  /** First line on the button, a verb: Learn, Review, Cards, Study, Add. */
  verb: string;
  /** Second line: the stop's title, a count, or a noun. */
  /** The second line on Go, under the verb; none for Learn, which says it all. */
  detail: string | null;
  /** Read out by VoiceOver. */
  label: string;
}

export interface GoState {
  /** The next kana lesson, when the kana course is on and not finished. */
  kanaNext: { title: string } | null;
  /**
   * A kana lesson was passed today. Kana comes first until then; after it the day goes on with
   * grammar (which is what counts for the day's plan and the streak), and kana comes back once that's done.
   */
  kanaToday: boolean;
  /** The next grammar stop not learned yet. */
  nextStop: { title: string } | null;
  /** Today's new stops are still to learn (the daily plan's target isn't met). */
  learnToday: boolean;
  grammarDue: number;
  cardsDue: number;
  /** New flashcards not seen yet, past today's limits. */
  cardsNewLeft: number;
  /** Top-level flashcard decks. */
  decks: number;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const kanaGo = (title: string): GoAction => ({ kind: 'kana', verb: 'Learn', detail: null, label: `Learn ${title}` });

/**
 * Go on the Line: a kana lesson (until one is passed today), today's new stop, its reviews, then
 * cards; past that, more kana, a new lesson or the timer.
 */
export function lineGo(s: GoState): GoAction {
  if (s.kanaNext && !s.kanaToday) return kanaGo(s.kanaNext.title);
  if (s.learnToday && s.nextStop) return { kind: 'learn', verb: 'Learn', detail: null, label: `Learn ${s.nextStop.title}` };
  if (s.grammarDue > 0) return { kind: 'review', verb: 'Review', detail: String(s.grammarDue), label: `Review ${plural(s.grammarDue, 'grammar point')}` };
  if (s.cardsDue > 0) return { kind: 'cards', verb: 'Cards', detail: String(s.cardsDue), label: `Grammar is done, study ${plural(s.cardsDue, 'due card')}` };
  if (s.kanaNext) return kanaGo(s.kanaNext.title);
  if (s.nextStop) return { kind: 'more', verb: 'New lesson', detail: null, label: `New lesson: ${s.nextStop.title}` };
  return { kind: 'time', verb: 'Study', detail: 'time', label: 'Open study time' };
}

/** How many new cards "10 extra" adds once the day's cards are done. */
export const EXTRA_CARDS = 10;

/**
 * Go on Cards: every due card across the decks; with no decks, add one; once they're all done,
 * 10 extra new cards; with no new cards left either, whatever the Line would do.
 */
export function cardsGo(s: GoState): GoAction {
  if (s.decks === 0) return { kind: 'addDeck', verb: 'Add', detail: 'deck', label: 'Add a deck' };
  if (s.cardsDue > 0) return { kind: 'cards', verb: 'Study', detail: String(s.cardsDue), label: `Study ${plural(s.cardsDue, 'card')} from every deck` };
  if (s.cardsNewLeft > 0) return { kind: 'extraCards', verb: `${EXTRA_CARDS} extra`, detail: null, label: `Study ${EXTRA_CARDS} extra new cards` };
  return lineGo(s);
}

/** The card above the Go button on the Line: what the next stop is, or why it's not grammar right now. */
export type NextCard =
  | { kind: 'kana'; title: string }
  | { kind: 'stop'; title: string; reviewsFirst: number }
  | { kind: 'reviews'; learned: string | null; count: number }
  | { kind: 'grammarDone'; cardsDue: number }
  | { kind: 'allDone' };

/** Follows `lineGo`, so the card and Go always agree. */
export function nextCard(s: GoState & { learnedTodayTitle: string | null }): NextCard {
  if (s.kanaNext && !s.kanaToday) return { kind: 'kana', title: s.kanaNext.title };
  if (s.learnToday && s.nextStop) return { kind: 'stop', title: s.nextStop.title, reviewsFirst: s.grammarDue };
  if (s.grammarDue > 0) return { kind: 'reviews', learned: s.learnedTodayTitle, count: s.grammarDue };
  if (s.cardsDue > 0) return { kind: 'grammarDone', cardsDue: s.cardsDue };
  if (s.kanaNext) return { kind: 'kana', title: s.kanaNext.title };
  return { kind: 'allDone' };
}
