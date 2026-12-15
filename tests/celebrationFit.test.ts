import { AIRY, AIRY_MIN_HERO_SCALE, fitCelebration, ROOMY, TIGHT, type CelebrationSizes } from '@/components/celebrationFit';

/** Total height the screen uses with a fit, as Celebration lays it out. */
function used(s: CelebrationSizes, fit: ReturnType<typeof fitCelebration>): number {
  const sections = 1 + (s.stats > 0 ? 1 : 0) + (s.actions > 0 ? 1 : 0);
  const hero = fit.heroScale > 0 ? s.hero * fit.heroScale + fit.heroGap : 0;
  return 2 * fit.padding + hero + s.text + s.stats + s.actions + (sections - 1) * fit.gap;
}

// A finished lesson: the stamp, title and reviews line, the quiz score, the streak badge and two buttons.
const lesson = { hero: 150, text: 100, stats: 56, actions: 200 };

describe('fitCelebration', () => {
  it('keeps the airy layout when everything fits', () => {
    const fit = fitCelebration({ available: 800, ...lesson });
    expect(fit).toEqual({ ...AIRY, heroScale: 1, overflow: false });
  });

  it('shrinks the hero before it tightens the spacing', () => {
    const fit = fitCelebration({ available: 640, ...lesson });
    expect(fit).toMatchObject({ padding: AIRY.padding, gap: AIRY.gap, overflow: false });
    expect(fit.heroScale).toBeLessThan(1);
    expect(fit.heroScale).toBeGreaterThanOrEqual(AIRY_MIN_HERO_SCALE);
  });

  it('leaves the hero out before it tightens the spacing', () => {
    const fit = fitCelebration({ available: 560, ...lesson });
    expect(fit).toEqual({ ...AIRY, heroScale: 0, overflow: false });
  });

  it('tightens the spacing only when even the airy page without the hero is too tall', () => {
    const fit = fitCelebration({ available: 480, ...lesson });
    expect(fit).toEqual({ ...ROOMY, heroScale: 0, overflow: false });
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

  it('scrolls only when even the text and buttons alone are taller than the screen', () => {
    const fit = fitCelebration({ available: 380, ...lesson });
    expect(fit).toMatchObject({ heroScale: 0, overflow: true });
  });

  it('copes with no stats and no actions', () => {
    expect(fitCelebration({ available: 300, hero: 124, text: 80, stats: 0, actions: 0 })).toEqual({ ...AIRY, heroScale: 1, overflow: false });
    expect(fitCelebration({ available: 110, hero: 0, text: 80, stats: 0, actions: 0 })).toEqual({ ...TIGHT, heroScale: 1, overflow: false });
  });
});
