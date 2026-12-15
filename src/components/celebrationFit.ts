/** Spacing for the end-of-session screen: roomy when there's space, tighter on short screens. */
export const ROOMY = { padding: 24, gap: 26, heroGap: 14 } as const;
export const TIGHT = { padding: 12, gap: 14, heroGap: 8 } as const;
/** Below this the hero is too small to read as a picture, so it's left out instead. */
export const MIN_HERO_SCALE = 0.35;

export interface CelebrationSizes {
  /** Height of the screen area the celebration has. */
  available: number;
  /** Natural height of the hero (the frog or the stamps). */
  hero: number;
  /** Title and subtitle. */
  text: number;
  /** The row of big numbers, 0 when there is none. */
  stats: number;
  /** The buttons and badges under the numbers, 0 when there are none. */
  actions: number;
}

export interface CelebrationFit {
  padding: number;
  gap: number;
  heroGap: number;
  /** 1 at full size; 0 when the hero is left out. */
  heroScale: number;
  /** True only when nothing fits even without the hero (very large text): the page scrolls then. */
  overflow: boolean;
}

/** Height of everything but the hero, for one set of spacing. */
function rest(s: CelebrationSizes, space: { padding: number; gap: number }): number {
  const sections = 1 + (s.stats > 0 ? 1 : 0) + (s.actions > 0 ? 1 : 0);
  return 2 * space.padding + s.text + s.stats + s.actions + (sections - 1) * space.gap;
}

/**
 * Lay the end-of-session screen out so it always fits without scrolling: first the roomy
 * spacing, then tighter spacing, then a smaller hero, and on the shortest screens no hero.
 */
export function fitCelebration(s: CelebrationSizes): CelebrationFit {
  if (s.hero <= 0) {
    for (const space of [ROOMY, TIGHT]) {
      if (rest(s, space) <= s.available) return { ...space, heroScale: 1, overflow: false };
    }
    return { ...TIGHT, heroScale: 1, overflow: true };
  }
  if (rest(s, ROOMY) + ROOMY.heroGap + s.hero <= s.available) return { ...ROOMY, heroScale: 1, overflow: false };
  const room = s.available - rest(s, TIGHT) - TIGHT.heroGap;
  const scale = Math.min(1, room / s.hero);
  if (scale >= MIN_HERO_SCALE) return { ...TIGHT, heroScale: scale, overflow: false };
  return { ...TIGHT, heroScale: 0, overflow: rest(s, TIGHT) > s.available };
}
