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

export interface TourStep {
  page: TourPage;
  /** What to point at. With none, the card sits in the middle of the screen. */
  target?: TourTargetId;
  title: string;
  body: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    page: 'line',
    title: 'Welcome to Kaeru!',
    body: 'Here’s a quick look around, about a minute. Tap Next to move on, or Skip whenever you like.',
  },
  {
    page: 'line',
    target: 'nextStop',
    title: 'Your next stop',
    body: 'Each grammar point is a stop on a train line, and this card shows the next one. Tap it to read about that grammar before you learn it.',
  },
  {
    page: 'line',
    target: 'go',
    title: 'Tap Go',
    body: 'Go always starts the one next thing for today: a new lesson, your reviews or your flashcards. When you’re not sure what to do, tap Go.',
  },
  {
    page: 'line',
    target: 'lineLevels',
    title: 'Switch lines',
    body: 'There’s a line for each JLPT level, N5 to N1. Tap one to see its stops. Filled-in stops are learned, and amber rings are due for review.',
  },
  {
    page: 'line',
    target: 'streak',
    title: 'Your streak',
    body: 'The flame counts the days in a row you’ve studied. It lights up once you meet today’s goal. Tap it to see your progress.',
  },
  {
    page: 'line',
    target: 'clock',
    title: 'Study time',
    body: 'Studying from a book or a class? Tap the clock to start a timer. That time counts toward your daily goal and your streak.',
  },
  {
    page: 'line',
    target: 'search',
    title: 'Search',
    body: 'Tap the magnifier to find any grammar point on every line.',
  },
  {
    page: 'cards',
    target: 'cardsAdd',
    title: 'Your flashcards',
    body: 'The Cards tab holds your vocabulary decks. Tap + to add cards, start a new deck or import one from Anki.',
  },
  {
    page: 'cards',
    target: 'cardsUpNext',
    title: 'Cards for today',
    body: 'This shows how many cards are waiting today. Tap it to study them. On this tab, Go starts your flashcards.',
  },
  {
    page: 'you',
    target: 'youProgress',
    title: 'Your progress',
    body: 'Tap your frog at the top of the Line or Cards page to get here. Progress shows your streak, the grammar you’ve learned and your study time.',
  },
  {
    page: 'you',
    target: 'youStamps',
    title: 'Stamp book',
    body: 'Every stop you learn gives you a stamp. Finish a whole line to earn its line stamp.',
  },
  {
    page: 'you',
    target: 'youSettings',
    title: 'Settings',
    body: 'Choose how many new stops you get a day, turn on reminders, pick a theme and back up your progress here.',
  },
  {
    page: 'line',
    title: 'Save words as you go',
    body: 'In lessons and reviews, press and hold any Japanese word to look it up and save it to a deck.',
  },
  {
    page: 'line',
    title: 'You’re all set',
    body: 'Tap Go to start your first lesson. You can take this tour again from Help and about.',
  },
];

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
