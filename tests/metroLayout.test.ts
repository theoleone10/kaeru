import { layoutMetro, mix, polylinePath, type MetroLayout } from '../src/map/metroLayout';

const LINES = ['kana', 'N5', 'N4', 'N3', 'N2', 'N1'];

/** The straight parts in order, as leg names with how many stops each holds. */
function runs(map: MetroLayout) {
  const out: { leg: string; n: number }[] = [];
  for (const s of map.stops) {
    const last = out[out.length - 1];
    if (last && last.leg === s.leg) last.n++;
    else out.push({ leg: s.leg, n: 1 });
  }
  return out;
}

describe('the Line as a metro map', () => {
  const maps = LINES.map((seed) => ({ seed, phone: layoutMetro(40, 390, 140, { seed }), pad: layoutMetro(40, 620, 0, { seed }) }));

  it('places every stop once, top to bottom', () => {
    for (const { phone } of maps) {
      expect(phone.stops).toHaveLength(40);
      for (let i = 1; i < phone.stops.length; i++) expect(phone.stops[i].y).toBeGreaterThanOrEqual(phone.stops[i - 1].y);
      expect(phone.stops[0].y).toBeGreaterThan(140);
    }
  });

  it('winds down one side, across, and down the other side', () => {
    for (const { phone } of maps) {
      const r = runs(phone);
      for (let i = 0; i < r.length; i++) {
        if (i % 2 === 1) expect(r[i].leg).toBe('across');
        else expect(r[i].leg).not.toBe('across');
        if (i % 2 === 0 && i + 2 < r.length) expect(r[i + 2].leg).not.toBe(r[i].leg);
      }
    }
  });

  it('varies the stretches like a real line', () => {
    for (const { phone } of maps) {
      const sides = runs(phone).filter((r) => r.leg !== 'across').slice(0, -1).map((r) => r.n);
      for (const n of sides) {
        expect(n).toBeGreaterThanOrEqual(2);
        expect(n).toBeLessThanOrEqual(4);
      }
      // Not one even zigzag: the stretches differ, and the down parts don't all sit at one x.
      expect(new Set(sides).size).toBeGreaterThan(1);
      const leftX = phone.stops.filter((s) => s.leg === 'left').map((s) => Math.round(s.x));
      expect(new Set(leftX).size).toBeGreaterThan(1);
    }
  });

  it('gives every line its own route, and the same route every time', () => {
    const paths = maps.map(({ phone }) => polylinePath(phone.track));
    expect(new Set(paths).size).toBe(LINES.length);
    expect(polylinePath(layoutMetro(40, 390, 140, { seed: 'N4' }).track)).toBe(paths[LINES.indexOf('N4')]);
  });

  it('keeps the track inside the map', () => {
    for (const { phone, pad } of maps) {
      for (const [map, w] of [[phone, 390], [pad, 620]] as const) {
        for (const p of map.track) {
          expect(p.x).toBeGreaterThanOrEqual(22 - 0.01);
          expect(p.x).toBeLessThanOrEqual(w - 22 + 0.01);
        }
        expect(map.height).toBeGreaterThan(Math.max(...map.track.map((p) => p.y)));
      }
    }
  });

  it('keeps stops apart and their names readable', () => {
    for (const { phone, pad } of maps) {
      for (const map of [phone, pad]) {
        for (let i = 1; i < map.stops.length; i++) {
          const a = map.stops[i - 1];
          const b = map.stops[i];
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(60);
        }
        for (const s of map.stops) expect(s.labelWidth).toBeGreaterThanOrEqual(48);
      }
    }
  });

  it('puts each stop on a straight part of the track', () => {
    for (const { phone } of maps) {
      for (const s of phone.stops) {
        const [prev, at, next] = [phone.track[s.trackIndex - 1], phone.track[s.trackIndex], phone.track[s.trackIndex + 1]];
        expect(at).toMatchObject({ x: s.x, y: s.y });
        const cross = (at.x - prev.x) * (next.y - at.y) - (at.y - prev.y) * (next.x - at.x);
        expect(Math.abs(cross)).toBeLessThan(1e-6);
      }
    }
  });

  it('fits more stops across on a wide iPad column', () => {
    const across = (m: MetroLayout) => m.stops.filter((s) => s.leg === 'across').length;
    const phone = maps.reduce((n, m) => n + across(m.phone), 0);
    const pad = maps.reduce((n, m) => n + across(m.pad), 0);
    expect(pad).toBeGreaterThan(phone);
  });

  it('handles one stop, an empty line and a narrow window', () => {
    expect(layoutMetro(1, 390, 0).stops).toHaveLength(1);
    expect(layoutMetro(0, 390, 0).stops).toHaveLength(0);
    expect(layoutMetro(30, 200, 0, { seed: 'N5' }).stops).toHaveLength(30);
  });

  it('draws paths with round corners and lighter colours', () => {
    expect(polylinePath([{ x: 0, y: 0 }, { x: 10.04, y: 5 }])).toBe('M0 0 L10 5');
    const corner = [{ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 100, y: 100 }];
    expect(polylinePath(corner, 20)).toBe('M0 0 L0 80 Q0 100 20 100 L100 100');
    expect(polylinePath(corner, 20, 1)).toBe('M0 0 L0 100');
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
  });
});
