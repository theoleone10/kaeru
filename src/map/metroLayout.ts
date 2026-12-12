/**
 * Where each stop sits on the Line: a metro-map track that winds down the screen like a real
 * train line. It runs down one side, bends across, then down the other side, but every stretch
 * is a little different: some sides hold two stops and some four, the track steps sideways on
 * the way down, jogs down partway across, and its bends come in different sizes.
 *
 * The route comes from a seed (the line's name), so each line keeps its own shape every time
 * the app opens. Stops sit on straight parts only, so labels never land on a bend.
 *
 * Pure geometry, so it's tested without rendering.
 */

/** Which straight part a stop is on; it decides where its label goes. */
export type Leg = 'left' | 'right' | 'across';

export interface MapPoint {
  x: number;
  y: number;
}

export interface PlacedStop extends MapPoint {
  leg: Leg;
  /** Index of this stop in `track`, so the travelled part can be drawn up to it. */
  trackIndex: number;
  /** Room for the label beside or under the stop. */
  labelWidth: number;
}

export interface MetroLayout {
  stops: PlacedStop[];
  /** The track as one polyline: corners and stops, from the first stub to the last. */
  track: MapPoint[];
  /** Where the track leaves the map after the last stop (for a change to the next line). */
  end: MapPoint;
  /** Which way the track was heading at the end. */
  endHeading: 'down' | 'left' | 'right';
  height: number;
}

export interface MetroOptions {
  /** Shortest distance between stops on the down parts; some gaps are longer. */
  spacing?: number;
  /** Most stops a down part holds; each holds between two and this many. */
  perSide?: number;
  /** Largest 45° bend. */
  bend?: number;
  /** Smallest gap between stops on an across part. */
  minAcross?: number;
  /** Space from the edge of the map to the track's outer straight parts. */
  inset?: number;
  /** Picks the route. The same seed and width always give the same route. */
  seed?: string;
}

const SIDE_SWAY = 44; // how far a down part may sit in from the edge
const JOG = 30; // size of a sideways step or a downward jog

/** The track's straight parts, in order, for as many laps as `count` stops need. */
export function layoutMetro(count: number, width: number, top: number, opts: MetroOptions = {}): MetroLayout {
  const rand = random(opts.seed ?? 'line');
  const between = (lo: number, hi: number) => lo + (hi - lo) * rand();
  const pick = (lo: number, hi: number) => Math.floor(between(lo, hi + 1 - 1e-9));
  const spacing = opts.spacing ?? 64;
  const maxSide = Math.max(2, opts.perSide ?? 4);
  const inset = opts.inset ?? 22;
  const minAcross = opts.minAcross ?? 76;
  const L = inset;
  const R = Math.max(L + 80, width - inset);
  const roomy = R - L >= 260;
  const sway = roomy ? SIDE_SWAY : 0;
  const maxBend = Math.min(opts.bend ?? 56, (R - L) / 5);
  const minBend = Math.min(36, maxBend);

  // Each line starts on its own side, so no two lines look alike.
  const startRight = rand() < 0.5;
  const track: MapPoint[] = [{ x: startRight ? R - (roomy ? between(0, sway / 2) : 0) : L + (roomy ? between(0, sway / 2) : 0), y: top }];
  const stops: PlacedStop[] = [];
  let { x, y } = track[0];
  let lap = 0;
  const add = (p: MapPoint) => track.push(p);
  const place = (p: MapPoint, leg: Leg, labelWidth: number) => {
    add(p);
    stops.push({ ...p, leg, trackIndex: track.length - 1, labelWidth });
  };
  const sideLabel = (px: number, leg: Leg) => Math.max(60, (leg === 'left' ? R - px : px - L) - 40);

  while (stops.length < count) {
    const goingRight = (lap + (startRight ? 1 : 0)) % 2 === 0;
    const leg: Leg = goingRight ? 'left' : 'right';
    // Down one side, with now and then a sideways step between two stops.
    const onSide = lap === 0 ? Math.max(2, pick(2, maxSide)) : pick(2, maxSide);
    const stepAt = roomy && onSide >= 3 && rand() < 0.6 ? pick(1, onSide - 1) : -1;
    for (let i = 0; i < onSide && stops.length < count; i++) {
      const gap = spacing + Math.round(between(0, 16));
      if (i === stepAt) {
        // Step inward or outward, staying within the side's sway.
        const inward = goingRight ? 1 : -1;
        const offset = Math.abs(x - (goingRight ? L : R));
        const canIn = offset + JOG <= sway;
        const canOut = offset >= JOG;
        const dx = canIn && (!canOut || rand() < 0.5) ? inward * JOG : canOut ? -inward * JOG : 0;
        if (dx !== 0) {
          add({ x, y: y + gap / 2 });
          x += dx;
          y += gap / 2 + JOG;
          add({ x, y });
          y -= gap / 2;
        }
      }
      y += i === 0 ? gap / 2 : gap;
      place({ x, y }, leg, sideLabel(x, leg));
    }
    if (stops.length >= count) break;
    y += spacing / 2;

    // Where the other side runs this lap.
    const nextX = goingRight ? R - (roomy ? between(0, sway) : 0) : L + (roomy ? between(0, sway) : 0);
    const dir = goingRight ? 1 : -1;
    const bendIn = between(minBend, maxBend);
    const bendOut = between(minBend, maxBend);
    add({ x, y });
    x += dir * bendIn;
    y += bendIn;
    add({ x, y });
    const across = Math.abs(nextX - x) - bendOut;
    // Sometimes the track drops a little partway across, like a line finding its way between streets.
    const jog = across >= minAcross * 2 + JOG && rand() < 0.55 ? JOG : 0;
    const most = Math.max(1, Math.floor((across - jog) / minAcross));
    const onAcross = Math.max(1, Math.min(most, pick(Math.max(1, most - 1), most)));
    const gap = (across - jog) / onAcross;
    const jogAt = jog ? pick(1, onAcross - 1) : -1;
    const acrossLabel = Math.max(48, Math.min(120, gap - 8));
    const startX = x;
    for (let i = 0; i < onAcross && stops.length < count; i++) {
      if (i === jogAt) {
        const at = startX + dir * gap * i;
        add({ x: at, y });
        y += jog;
        add({ x: at + dir * jog, y });
      }
      const shift = jogAt >= 0 && i >= jogAt ? jog : 0;
      place({ x: startX + dir * (gap * (i + 0.5) + shift), y }, 'across', acrossLabel);
    }
    x = startX + dir * across;
    if (stops.length >= count) break;
    add({ x, y });
    // Bend down onto the other side.
    x += dir * bendOut;
    y += bendOut;
    add({ x, y });
    lap++;
  }

  // A short stub past the last stop, in the direction the track was going.
  const last = track[track.length - 1];
  const lastStop = stops[stops.length - 1];
  let endHeading: MetroLayout['endHeading'] = 'down';
  let end: MapPoint = { x: last.x, y: last.y + spacing / 2 };
  if (lastStop?.leg === 'across') {
    const prev = track[lastStop.trackIndex - 1];
    const dir = lastStop.x >= (prev?.x ?? lastStop.x) ? 1 : -1;
    endHeading = dir > 0 ? 'right' : 'left';
    end = { x: last.x + dir * 36, y: last.y };
  }
  track.push(end);
  const height = Math.max(...track.map((p) => p.y), top) + spacing;
  return { stops, track, end, endHeading, height };
}

/** A small seeded random number generator, so a line's route never changes between launches. */
export function random(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let t = h >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * SVG path data for a polyline. With a `radius`, the corners are rounded so the track curves
 * like a train line. `until` stops the path at that point, with the same corners as the full
 * path, so the travelled part lies exactly on top of the track.
 */
export function polylinePath(points: readonly MapPoint[], radius = 0, until = points.length - 1): string {
  const last = Math.min(until, points.length - 1);
  if (last < 0) return '';
  let d = `M${round(points[0].x)} ${round(points[0].y)}`;
  for (let i = 1; i <= last; i++) {
    const p = points[i];
    const next = points[i + 1];
    if (radius > 0 && i < last && next) {
      const prev = points[i - 1];
      const a = Math.hypot(p.x - prev.x, p.y - prev.y);
      const b = Math.hypot(next.x - p.x, next.y - p.y);
      const r = Math.min(radius, a / 2, b / 2);
      const straight = Math.abs((p.x - prev.x) * (next.y - p.y) - (p.y - prev.y) * (next.x - p.x)) < 1e-6;
      if (r > 0 && !straight) {
        const inX = p.x - ((p.x - prev.x) / a) * r;
        const inY = p.y - ((p.y - prev.y) / a) * r;
        const outX = p.x + ((next.x - p.x) / b) * r;
        const outY = p.y + ((next.y - p.y) / b) * r;
        d += ` L${round(inX)} ${round(inY)} Q${round(p.x)} ${round(p.y)} ${round(outX)} ${round(outY)}`;
        continue;
      }
    }
    d += ` L${round(p.x)} ${round(p.y)}`;
  }
  return d;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** A colour part of the way from `from` to `to` (both #RRGGBB), for the lighter track ahead. */
export function mix(from: string, to: string, amount: number): string {
  const a = hex(from);
  const b = hex(to);
  if (!a || !b) return from;
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * amount));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function hex(c: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
