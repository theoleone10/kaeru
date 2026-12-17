import { dimPath, holeFor, moveFor, PAGE_PATH, placeCard, stopLabel, TOUR_STEPS } from '@/tour/steps';
import { endTour, nextTourStep, previousTourStep, setTourRect, startTour, tourState } from '@/tour/tour';

const phone = { width: 390, height: 844 };
const insets = { top: 47, bottom: 34 };

describe('tour steps', () => {
  it('opens and closes on the Line with no target, so it can always be read', () => {
    const first = TOUR_STEPS[0];
    const last = TOUR_STEPS[TOUR_STEPS.length - 1];
    expect(first.page).toBe('line');
    expect(first.target).toBeUndefined();
    expect(last.page).toBe('line');
    expect(last.target).toBeUndefined();
  });

  it('visits the Line, Cards and You, in that order', () => {
    const pages = TOUR_STEPS.map((s) => s.page).filter((p, i, all) => p !== all[i - 1]);
    expect(pages).toEqual(['line', 'cards', 'you', 'line']);
  });

  it('points at each target once and says something for every step', () => {
    const targets = TOUR_STEPS.flatMap((s) => (s.target ? [s.target] : []));
    expect(new Set(targets).size).toBe(targets.length);
    for (const s of TOUR_STEPS) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.body.length).toBeGreaterThan(0);
    }
  });

  it('matches the buttons the cards show', () => {
    // The first card's button reads "Show me" and the last one's "Let’s go".
    expect(TOUR_STEPS[0].body).toContain('Show me');
    expect(TOUR_STEPS[0].body).not.toMatch(/Tap Next/);
    expect(TOUR_STEPS[TOUR_STEPS.length - 1].body).toContain('Let’s go');
  });

  it('never names the big button, since its label changes through the day', () => {
    for (const s of TOUR_STEPS) expect(`${s.title} ${s.body}`).not.toMatch(/\bGo\b/);
  });

  it('gives Kaeru a face on every card and ends on a cheer', () => {
    for (const s of TOUR_STEPS) expect(['happy', 'cheer', 'think']).toContain(s.mood);
    expect(TOUR_STEPS[TOUR_STEPS.length - 1].mood).toBe('cheer');
  });

  it('counts the middle steps as stops on the line', () => {
    expect(stopLabel(0)).toBeNull();
    expect(stopLabel(1)).toBe(`Stop 1 of ${TOUR_STEPS.length - 2}`);
    expect(stopLabel(TOUR_STEPS.length - 2)).toBe(`Stop ${TOUR_STEPS.length - 2} of ${TOUR_STEPS.length - 2}`);
    expect(stopLabel(TOUR_STEPS.length - 1)).toBeNull();
  });
});

describe('moveFor', () => {
  it('stays put on the right page', () => {
    expect(moveFor('/', 'line')).toBe('none');
    expect(moveFor('/decks', 'cards')).toBe('none');
    expect(moveFor('/profile', 'you')).toBe('none');
  });

  it('switches tabs between the Line and Cards', () => {
    expect(moveFor('/', 'cards')).toBe('tab');
    expect(moveFor('/decks', 'line')).toBe('tab');
  });

  it('opens You on top, and closes pages on top to get back to a tab', () => {
    expect(moveFor('/decks', 'you')).toBe('push');
    expect(moveFor('/profile', 'line')).toBe('dismiss');
    expect(moveFor('/settings/about', 'line')).toBe('dismiss');
  });

  it('knows where each page lives', () => {
    expect(PAGE_PATH).toEqual({ line: '/', cards: '/decks', you: '/profile' });
  });
});

describe('holeFor', () => {
  it('pads the target', () => {
    expect(holeFor({ x: 100, y: 200, width: 50, height: 40 }, phone, 6)).toEqual({ x: 94, y: 194, width: 62, height: 52 });
  });

  it('keeps the hole on the screen when the target runs off it', () => {
    const hole = holeFor({ x: 20, y: 600, width: 350, height: 500 }, phone, 6);
    expect(hole).toEqual({ x: 14, y: 594, width: 362, height: phone.height - 594 });
  });

  it('has no hole for a target that is missing, empty or off the screen', () => {
    expect(holeFor(undefined, phone)).toBeNull();
    expect(holeFor({ x: 0, y: 0, width: 0, height: 10 }, phone)).toBeNull();
    expect(holeFor({ x: 10, y: 2000, width: 100, height: 40 }, phone)).toBeNull();
  });
});

describe('placeCard', () => {
  it('goes under a target near the top', () => {
    expect(placeCard({ x: 0, y: 60, width: 100, height: 44 }, phone, insets)).toEqual({ kind: 'below', top: 60 + 44 + 14 });
  });

  it('goes over a target near the bottom, like Go', () => {
    expect(placeCard({ x: 150, y: 700, width: 96, height: 96 }, phone, insets)).toEqual({ kind: 'above', bottom: phone.height - 700 + 14 });
  });

  it('sits in the middle with no target', () => {
    expect(placeCard(null, phone, insets)).toEqual({ kind: 'center' });
  });
});

describe('dimPath', () => {
  it('covers the whole screen with no hole', () => {
    expect(dimPath(phone, null)).toBe('M0 0H390V844H0Z');
  });

  it('cuts a rounded hole, never rounder than the hole is small', () => {
    const path = dimPath(phone, { x: 10, y: 20, width: 30, height: 12 }, 18);
    expect(path.startsWith('M0 0H390V844H0Z')).toBe(true);
    expect(path).toContain('A6 6 0 0 1');
    expect(path).toMatch(/Z$/);
  });
});

describe('tour state', () => {
  afterEach(() => endTour());

  it('walks forward and back, and ends after the last step', () => {
    startTour();
    expect(tourState().step).toBe(0);
    previousTourStep();
    expect(tourState().step).toBe(0);
    expect(nextTourStep()).toBe(true);
    expect(tourState().step).toBe(1);
    previousTourStep();
    expect(tourState().step).toBe(0);
    for (let i = 1; i < TOUR_STEPS.length; i++) expect(nextTourStep()).toBe(true);
    expect(tourState().step).toBe(TOUR_STEPS.length - 1);
    expect(nextTourStep()).toBe(false);
    expect(tourState().step).toBeNull();
  });

  it('can be quit from any step, and started again afterwards', () => {
    for (let at = 0; at < TOUR_STEPS.length; at++) {
      startTour();
      for (let i = 0; i < at; i++) nextTourStep();
      expect(tourState().step).toBe(at);
      endTour();
      expect(tourState()).toEqual({ step: null, rects: {} });
      // Nothing moves once it's over.
      expect(nextTourStep()).toBe(false);
      previousTourStep();
      expect(tourState().step).toBeNull();
    }
    startTour();
    expect(tourState().step).toBe(0);
  });

  it('keeps where targets are, and forgets them when it starts again', () => {
    startTour();
    const before = tourState();
    setTourRect('go', { x: 1, y: 2, width: 3, height: 4 });
    expect(tourState().rects.go).toEqual({ x: 1, y: 2, width: 3, height: 4 });
    expect(tourState()).not.toBe(before);
    const same = tourState();
    setTourRect('go', { x: 1, y: 2, width: 3, height: 4 });
    expect(tourState()).toBe(same);
    startTour();
    expect(tourState().rects).toEqual({});
  });

  it('does nothing when it is not running', () => {
    expect(nextTourStep()).toBe(false);
    previousTourStep();
    expect(tourState().step).toBeNull();
  });
});
