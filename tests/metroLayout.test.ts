import { layoutMetro, mix, polylinePath } from '../src/map/metroLayout';

describe('the Line as a metro map', () => {
  const phone = layoutMetro(40, 390, 140);

  it('places every stop once, top to bottom', () => {
    expect(phone.stops).toHaveLength(40);
    for (let i = 1; i < phone.stops.length; i++) expect(phone.stops[i].y).toBeGreaterThanOrEqual(phone.stops[i - 1].y);
    expect(phone.stops[0].y).toBeGreaterThan(140);
  });

  it('snakes: down the left, across, down the right, back across', () => {
    const legs = phone.stops.slice(0, 10).map((s) => s.leg);
    expect(legs).toEqual(['left', 'left', 'left', 'across', 'across', 'across', 'right', 'right', 'right', 'across']);
    const left = phone.stops.filter((s) => s.leg === 'left').map((s) => s.x);
    const right = phone.stops.filter((s) => s.leg === 'right').map((s) => s.x);
    expect(new Set(left).size).toBe(1);
    expect(new Set(right).size).toBe(1);
    expect(right[0]).toBeGreaterThan(left[0]);
  });

  it('keeps the track inside the map', () => {
    for (const p of phone.track) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(390);
    }
    expect(phone.height).toBeGreaterThan(Math.max(...phone.track.map((p) => p.y)));
  });

  it('keeps stops apart', () => {
    for (let i = 1; i < phone.stops.length; i++) {
      const a = phone.stops[i - 1];
      const b = phone.stops[i];
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(60);
    }
  });

  it('puts each stop on the track', () => {
    for (const s of phone.stops) expect(phone.track[s.trackIndex]).toMatchObject({ x: s.x, y: s.y });
  });

  it('fits more stops across on a wide iPad column', () => {
    const wide = layoutMetro(40, 620, 0);
    expect(wide.stops.filter((s) => s.leg === 'across').length).toBeGreaterThan(phone.stops.filter((s) => s.leg === 'across').length);
  });

  it('handles one stop and an empty line', () => {
    expect(layoutMetro(1, 390, 0).stops).toHaveLength(1);
    expect(layoutMetro(0, 390, 0).stops).toHaveLength(0);
  });

  it('draws paths and lighter colours', () => {
    expect(polylinePath([{ x: 0, y: 0 }, { x: 10.04, y: 5 }])).toBe('M0 0 L10 5');
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });
});
