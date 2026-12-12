/**
 * Where each stop sits on the Line: a metro-map track that snakes down the screen, the way the
 * design draws it. Down the left side, a 45° bend, across, another bend, down the right side,
 * back across, and so on. Stops sit on the straight parts only, so labels never land on a bend.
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
  /** Distance between stops on the straight down parts. */
  spacing?: number;
  /** How many stops each down part holds. */
  perSide?: number;
  /** Size of each 45° bend. */
  bend?: number;
  /** Smallest gap between stops on an across part. */
  minAcross?: number;
  /** Space from the edge of the map to the track's outer straight parts. */
  inset?: number;
}

/** The track's straight parts, in order, for as many laps as `count` stops need. */
export function layoutMetro(count: number, width: number, top: number, opts: MetroOptions = {}): MetroLayout {
  const spacing = opts.spacing ?? 64;
  const perSide = Math.max(1, opts.perSide ?? 3);
  const inset = opts.inset ?? 22;
  const L = inset;
  const R = Math.max(L + 80, width - inset);
  const bend = Math.min(opts.bend ?? 48, (R - L) / 4);
  const across = R - L - 2 * bend;
  const perAcross = Math.max(1, Math.floor(across / (opts.minAcross ?? 76)));
  const acrossGap = across / perAcross;
  const sideLabel = Math.max(60, R - L - 40);
  const acrossLabel = Math.max(48, Math.min(120, acrossGap - 8));

  const track: MapPoint[] = [{ x: L, y: top }];
  const stops: PlacedStop[] = [];
  let x = L;
  let y = top;
  let lap = 0;
  const add = (p: MapPoint) => track.push(p);
  const place = (p: MapPoint, leg: Leg) => {
    add(p);
    stops.push({ ...p, leg, trackIndex: track.length - 1, labelWidth: leg === 'across' ? acrossLabel : sideLabel });
  };

  while (stops.length < count) {
    const goingRight = lap % 2 === 0;
    // Down one side.
    for (let i = 0; i < perSide && stops.length < count; i++) place({ x, y: y + spacing * (i + 0.5) }, goingRight ? 'left' : 'right');
    y += spacing * perSide;
    if (stops.length >= count) break;
    // Bend, then across.
    const dir = goingRight ? 1 : -1;
    add({ x, y });
    x += dir * bend;
    y += bend;
    add({ x, y });
    for (let i = 0; i < perAcross && stops.length < count; i++) place({ x: x + dir * acrossGap * (i + 0.5), y }, 'across');
    x += dir * across;
    if (stops.length >= count) break;
    add({ x, y });
    // Bend down onto the other side; leave room under the across labels.
    x += dir * bend;
    y += bend;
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
    end = { x: last.x + dir * Math.min(acrossGap / 2, 40), y: last.y };
  }
  track.push(end);
  const height = Math.max(...track.map((p) => p.y), top) + spacing;
  return { stops, track, end, endHeading, height };
}

/** SVG path data for a polyline. */
export function polylinePath(points: readonly MapPoint[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${round(p.x)} ${round(p.y)}`).join(' ');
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
