/** Spacing for the end-of-session screen: airy by default, tighter only when the hero can't give way. */
export const AIRY = { padding: 28, gap: 40, heroGap: 28 } as const;
export const ROOMY = { padding: 24, gap: 26, heroGap: 14 } as const;
export const TIGHT = { padding: 12, gap: 14, heroGap: 8 } as const;
/** Below this the hero is too small to read as a picture, so it's left out instead. */
export const MIN_HERO_SCALE = 0.35;
/** With airy spacing the hero may shrink to this before it's left out to keep the space. */
export const AIRY_MIN_HERO_SCALE = 0.5;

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
 * Lay the end-of-session screen out so it always fits without scrolling. The airy spacing
 * comes first: the hero shrinks, and is left out, before the spacing tightens. Only after
 * that does the spacing get roomy, then tight, each again shrinking and then leaving out the hero.
 */
export function fitCelebration(s: CelebrationSizes): CelebrationFit {
  const tiers = [
    { space: AIRY, minScale: AIRY_MIN_HERO_SCALE },
    { space: ROOMY, minScale: MIN_HERO_SCALE },
    { space: TIGHT, minScale: MIN_HERO_SCALE },
  ];
  for (const { space, minScale } of tiers) {
    if (s.hero > 0) {
      const scale = Math.min(1, (s.available - rest(s, space) - space.heroGap) / s.hero);
      if (scale >= minScale) return { ...space, heroScale: scale, overflow: false };
    }
    if (rest(s, space) <= s.available) return { ...space, heroScale: s.hero > 0 ? 0 : 1, overflow: false };
  }
  return { ...TIGHT, heroScale: s.hero > 0 ? 0 : 1, overflow: true };
}
