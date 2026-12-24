/*
 * The first-run tour: what each step says, which page it's on and what it points at.
 * Pure data and geometry, so it can be tested without a phone.
 */

/** The pages the tour visits. */
export type TourPage = 'line' | 'cards' | 'you';

/** Things on those pages a step can point at (each registers itself with `useTourTarget`). */
export type TourTargetId =
  | 'nextStop'
  | 'go'
  | 'lineLevels'
  | 'streak'
  | 'clock'
  | 'search'
  | 'cardsAdd'
  | 'cardsUpNext'
  | 'youProgress'
  | 'youStamps'
  | 'youSettings';

/** Kaeru's face on a step's card (the same moods the mascot has). */
export type TourMood = 'happy' | 'cheer' | 'think';

export interface TourStep {
  page: TourPage;
  /** What to point at. With none, the card sits in the middle of the screen. */
  target?: TourTargetId;
  /** How Kaeru looks on this step's card. */
  mood: TourMood;
  title: string;
  body: string;
}

/**
 * The copy is in Kaeru's own voice. The big round button's label changes through the day
 * ("Learn", "Review", "Add deck"…), so the steps call it "the big button" and never name it.
 */
export const TOUR_STEPS: readonly TourStep[] = [
  {
    page: 'line',
    mood: 'cheer',
    title: 'Hop aboard!',
    body: 'I’m Kaeru, and I’ll show you around. It takes about a minute. Tap Show me to start, or Skip if you’d rather explore on your own.',
  },
  {
    page: 'line',
    target: 'nextStop',
    mood: 'happy',
    title: 'Your next stop',
    body: 'Every grammar point is a stop on a train line, and this card shows where you’re headed next. Tap it to peek at the grammar before you learn it.',
  },
  {
    page: 'line',
    target: 'go',
    mood: 'cheer',
    title: 'The big button',
    body: 'This button always knows what’s next: a new lesson, your reviews or your flashcards, and its label changes to match. Not sure what to do? Just tap it.',
  },
  {
    page: 'line',
    target: 'lineLevels',
    mood: 'happy',
    title: 'Pick your line',
    body: 'Each JLPT level, from N5 to N1, has a line of its own. Filled stops are ones you’ve learned, and amber rings are ready for a review.',
  },
  {
    page: 'line',
    target: 'streak',
    mood: 'cheer',
    title: 'Keep the flame going',
    body: 'The flame counts the days in a row you’ve studied, and it lights up once you reach today’s goal. Tap it to see how you’re doing.',
  },
  {
    page: 'line',
    target: 'clock',
    mood: 'think',
    title: 'Studying somewhere else?',
    body: 'Working from a textbook or a class? Tap the clock to start a timer. That time counts toward your goal and your streak too.',
  },
  {
    page: 'line',
    target: 'search',
    mood: 'think',
    title: 'Looking for something?',
    body: 'Tap the magnifier to find any grammar point on any line.',
  },
  {
    page: 'cards',
    target: 'cardsAdd',
    mood: 'happy',
    title: 'Your flashcards',
    body: 'Your words live here on the Cards tab. Tap + to add cards, start a new deck or bring one over from Anki.',
  },
  {
    page: 'cards',
    target: 'cardsUpNext',
    mood: 'happy',
    title: 'Cards for today',
    body: 'Once you have a deck, this spot shows the cards waiting for you today. No decks yet? The starter deck here is a great first one.',
  },
  {
    page: 'you',
    target: 'youProgress',
    mood: 'happy',
    title: 'Your progress',
    body: 'Tap the frog at the top of the Line or Cards to get here. Progress shows your streak, what you’ve learned and how long you’ve studied.',
  },
  {
    page: 'you',
    target: 'youStamps',
    mood: 'cheer',
    title: 'Collect the stamps',
    body: 'Every stop you learn puts a stamp in your book. Finish a whole line to earn its special line stamp.',
  },
  {
    page: 'you',
    target: 'youSettings',
    mood: 'think',
    title: 'Make it yours',
    body: 'Choose how many new stops you get a day, turn on reminders, pick a theme and back up your progress.',
  },
  {
    page: 'line',
    mood: 'think',
    title: 'Grab words as you go',
    body: 'In lessons and reviews, press and hold any Japanese word to look it up and save it to a deck.',
  },
  {
    page: 'line',
    mood: 'cheer',
    title: 'You’re ready to ride!',
    body: 'Tap Let’s go, then the big button to start your first lesson. You can take this tour again any time from Help and about.',
  },
];

/** The little count on a middle step's card, in the train line's terms. */
export function stopLabel(step: number): string | null {
  if (step <= 0 || step >= TOUR_STEPS.length - 1) return null;
  return `Stop ${step} of ${TOUR_STEPS.length - 2}`;
}

/** The path each tour page lives at. */
export const PAGE_PATH: Record<TourPage, '/' | '/decks' | '/profile'> = { line: '/', cards: '/decks', you: '/profile' };

/** How to get from the page on screen to the one a step needs. */
export type TourMove = 'none' | 'tab' | 'push' | 'dismiss';

export function moveFor(pathname: string, page: TourPage): TourMove {
  const want = PAGE_PATH[page];
  if (pathname === want) return 'none';
  if (page === 'you') return 'push';
  // Line and Cards are tabs: switch tab when one is showing, otherwise close what's on top of them.
  if (pathname === '/' || pathname === '/decks') return 'tab';
  return 'dismiss';
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Room left around a pointed-at thing, so the ring doesn't touch it. */
export const HOLE_PAD = 6;
const GAP = 14;

/** The lit-up hole around a target, kept on the screen. Null when the target is off it. */
export function holeFor(target: Rect | undefined, screen: { width: number; height: number }, pad = HOLE_PAD): Rect | null {
  if (!target || target.width <= 0 || target.height <= 0) return null;
  const left = Math.max(0, target.x - pad);
  const top = Math.max(0, target.y - pad);
  const right = Math.min(screen.width, target.x + target.width + pad);
  const bottom = Math.min(screen.height, target.y + target.height + pad);
  if (right - left < 8 || bottom - top < 8) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Where the step's card goes: under the hole when it's in the top half of the screen, over it
 * otherwise, and in the middle when there's no hole. `top` and `bottom` are distances from the
 * screen's top and bottom edges.
 */
export function placeCard(
  hole: Rect | null,
  screen: { height: number },
  insets: { top: number; bottom: number },
): { kind: 'below'; top: number } | { kind: 'above'; bottom: number } | { kind: 'center' } {
  if (!hole) return { kind: 'center' };
  const room = { above: hole.y - insets.top, below: screen.height - insets.bottom - (hole.y + hole.height) };
  if (room.below >= room.above) return { kind: 'below', top: hole.y + hole.height + GAP };
  return { kind: 'above', bottom: screen.height - hole.y + GAP };
}

/** An SVG path that covers the screen except for a rounded hole (draw it with the even-odd rule). */
export function dimPath(screen: { width: number; height: number }, hole: Rect | null, radius = 18): string {
  const outer = `M0 0H${screen.width}V${screen.height}H0Z`;
  if (!hole) return outer;
  const { x, y, width: w, height: h } = hole;
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  const inner =
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
    `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  return `${outer}${inner}`;
}
