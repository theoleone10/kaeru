import { fitCelebration, MIN_HERO_SCALE, ROOMY, TIGHT, type CelebrationSizes } from '@/components/celebrationFit';

/** Total height the screen uses with a fit, as Celebration lays it out. */
function used(s: CelebrationSizes, fit: ReturnType<typeof fitCelebration>): number {
  const sections = 1 + (s.stats > 0 ? 1 : 0) + (s.actions > 0 ? 1 : 0);
  const hero = fit.heroScale > 0 ? s.hero * fit.heroScale + fit.heroGap : 0;
  return 2 * fit.padding + hero + s.text + s.stats + s.actions + (sections - 1) * fit.gap;
}

// A finished lesson with stamps, the streak badge, the day's dots and two buttons.
const lesson = { hero: 150, text: 110, stats: 56, actions: 320 };

describe('fitCelebration', () => {
  it('keeps the roomy layout when everything fits', () => {
    const fit = fitCelebration({ available: 800, ...lesson });
    expect(fit).toEqual({ ...ROOMY, heroScale: 1, overflow: false });
  });

  it('tightens the spacing, then shrinks the hero, on shorter screens', () => {
    const fit = fitCelebration({ available: 700, ...lesson });
    expect(fit.padding).toBe(TIGHT.padding);
    expect(fit.heroScale).toBeLessThanOrEqual(1);
    expect(fit.heroScale).toBeGreaterThanOrEqual(MIN_HERO_SCALE);
    expect(fit.overflow).toBe(false);
  });

  it('always fits without scrolling on every iPhone height', () => {
    // Space under the close button on an iPhone SE, mini, standard and Pro Max.
    for (const available of [560, 600, 680, 720, 760, 820]) {
      const s = { available, ...lesson };
      const fit = fitCelebration(s);
      expect(fit.overflow).toBe(false);
      expect(used(s, fit)).toBeLessThanOrEqual(available + 0.001);
    }
  });

  it('leaves the hero out rather than show it tiny', () => {
    const fit = fitCelebration({ available: 540, ...lesson });
    expect(fit.heroScale).toBe(0);
    expect(fit.overflow).toBe(false);
  });

  it('scrolls only when even the text and buttons alone are taller than the screen', () => {
    const fit = fitCelebration({ available: 400, ...lesson });
    expect(fit).toMatchObject({ heroScale: 0, overflow: true });
  });

  it('copes with no stats and no actions', () => {
    expect(fitCelebration({ available: 300, hero: 124, text: 80, stats: 0, actions: 0 })).toEqual({ ...ROOMY, heroScale: 1, overflow: false });
    expect(fitCelebration({ available: 110, hero: 0, text: 80, stats: 0, actions: 0 })).toEqual({ ...TIGHT, heroScale: 1, overflow: false });
  });
});
