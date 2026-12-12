import { cityBackdrop, seasonOf } from '../src/map/cityBackdrop';
import { layoutMetro } from '../src/map/metroLayout';

describe('the city behind the Line', () => {
  it('picks the season by month', () => {
    expect(seasonOf(new Date(2026, 3, 10, 12))).toBe('spring');
    expect(seasonOf(new Date(2026, 6, 10, 12))).toBe('summer');
    expect(seasonOf(new Date(2026, 9, 10, 12))).toBe('autumn');
    expect(seasonOf(new Date(2026, 11, 12, 12))).toBe('winter');
    expect(seasonOf(new Date(2027, 1, 1, 12))).toBe('winter');
  });

  it('draws the same city for the same seed and size', () => {
    const a = cityBackdrop(390, 3000, 'N5', 'winter');
    const b = cityBackdrop(390, 3000, 'N5', 'winter');
    expect(a).toEqual(b);
    expect(cityBackdrop(390, 3000, 'N4', 'winter').river).not.toEqual(a.river);
  });

  it('has streets, roads, a river and parks', () => {
    const c = cityBackdrop(390, 3000, 'N5', 'spring');
    expect(c.streets.length).toBeGreaterThan(0);
    expect(c.roads.length).toBeGreaterThan(0);
    expect(c.river.startsWith('M')).toBe(true);
    expect(c.parks.length).toBeGreaterThan(3);
    expect(c.crowns.length).toBeGreaterThan(0);
  });

  it('drifts snow, petals or leaves, but nothing in summer', () => {
    expect(cityBackdrop(390, 2000, 'N5', 'winter').drift).not.toBe('');
    expect(cityBackdrop(390, 2000, 'N5', 'spring').drift).not.toBe('');
    expect(cityBackdrop(390, 2000, 'N5', 'autumn').drift).not.toBe('');
    expect(cityBackdrop(390, 2000, 'N5', 'summer').drift).toBe('');
  });

  it('keeps parks clear of every stop and its name', () => {
    for (const seed of ['kana', 'N5', 'N4', 'N3', 'N2', 'N1']) {
      const map = layoutMetro(60, 390, 140, { seed });
      const c = cityBackdrop(390, map.height, seed, 'spring', map.stops);
      for (const p of c.parks) {
        for (const s of map.stops) {
          const inside = s.x >= p.x && s.x <= p.x + p.w && s.y >= p.y && s.y <= p.y + p.h;
          expect(inside).toBe(false);
          if (s.leg === 'left') {
            const label = s.y > p.y - 14 && s.y < p.y + p.h + 14 && s.x + 24 + s.labelWidth > p.x && s.x < p.x + p.w;
            expect(label).toBe(false);
          }
        }
      }
    }
  });
});
