/**
 * The faint city behind the Line: neighbourhoods of streets, main roads between them, a river and
 * parks, like the streets under a real subway map. Each neighbourhood has its own block size and
 * angle, so the city changes all the way down. The parks change with the season (cherry trees in spring,
 * green trees in summer, maples in autumn, snowy pines in winter), and a little snow, petals or
 * leaves drift over the map.
 *
 * Everything comes back as a handful of SVG paths, so a long line stays cheap to draw. The same
 * seed and size always give the same city. Pure geometry, so it's tested without rendering.
 */
import { random, type MapPoint } from '@/map/metroLayout';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export interface Park {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A station, and where its name sits (as `PlacedStop` gives it), so parks keep clear of both. */
export interface CityStop extends MapPoint {
  leg?: 'left' | 'right' | 'across';
  labelWidth?: number;
}

export interface CityBackdrop {
  streets: string;
  roads: string;
  river: string;
  parks: Park[];
  /** Tree crowns (blossom, leaves or pine) and their trunks. */
  crowns: string;
  trunks: string;
  /** Snow, petals or leaves; empty in summer. */
  drift: string;
}

/** The season on a date, by the month (as in Japan). */
export function seasonOf(date: Date): Season {
  const m = date.getMonth();
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}

const BLOCK = 44; // usual gap between small streets; each neighbourhood has its own
const DISTRICT = 520; // about how tall a neighbourhood is
const RIVER_STEP = 280; // the river swings from side to side every this many points
const PARK_STEP = 190; // about one park per this much map
const CLEAR = 16; // parks keep this far from a stop and its name, so trees never sit under either

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The city for a map `width` by `height`. `stops` are the stations, so parks (and their trees)
 * stay clear of them and their names.
 */
export function cityBackdrop(width: number, height: number, seed: string, season: Season, stops: readonly CityStop[] = []): CityBackdrop {
  const rand = random(`city:${seed}`);
  const between = (lo: number, hi: number) => lo + (hi - lo) * rand();

  // Neighbourhoods: the map is cut into stretches by main roads that slant across it, and each
  // stretch has its own streets, with their own block size, shape and angle, and its own avenue.
  const edges: { l: number; r: number }[] = [{ l: -40, r: -40 }];
  while (edges[edges.length - 1].l < height + 40 || edges[edges.length - 1].r < height + 40) {
    const last = edges[edges.length - 1];
    const mid = (last.l + last.r) / 2 + between(DISTRICT * 0.75, DISTRICT * 1.35);
    const tilt = between(-0.35, 0.35) * width;
    edges.push({ l: Math.max(last.l + DISTRICT / 2, mid - tilt / 2), r: Math.max(last.r + DISTRICT / 2, mid + tilt / 2) });
  }
  let streets = '';
  let roads = '';
  for (let i = 0; i + 1 < edges.length; i++) {
    const top = edges[i];
    const bottom = edges[i + 1];
    const area: MapPoint[] = [
      { x: -20, y: top.l },
      { x: width + 20, y: top.r },
      { x: width + 20, y: bottom.r },
      { x: -20, y: bottom.l },
    ];
    const angle = (between(-30, 30) * Math.PI) / 180;
    const along = between(BLOCK * 0.7, BLOCK * 1.35);
    const across = along * (rand() < 0.4 ? between(1.4, 1.9) : 1); // some have long blocks
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const normal = { x: -dir.y, y: dir.x };
    const centre = { x: width / 2, y: (top.l + top.r + bottom.l + bottom.r) / 4 };
    const reach = Math.hypot(width, bottom.l - top.l + Math.abs(bottom.r - top.r)) + BLOCK * 2;
    const grid = (d: MapPoint, n: MapPoint, step: number) => {
      for (let o = -reach; o <= reach; o += step) {
        const seg = clip({ x: centre.x + n.x * o, y: centre.y + n.y * o }, d, area);
        if (seg) streets += `M${r1(seg[0].x)} ${r1(seg[0].y)}L${r1(seg[1].x)} ${r1(seg[1].y)}`;
      }
    };
    grid(dir, normal, across);
    grid(normal, dir, along);
    // An avenue through the neighbourhood, along its streets.
    const off = between(-0.25, 0.25) * width;
    const avenue = rand() < 0.5 ? clip({ x: centre.x + normal.x * off, y: centre.y + normal.y * off }, dir, area) : clip({ x: centre.x + dir.x * off, y: centre.y + dir.y * off }, normal, area);
    if (avenue) roads += `M${r1(avenue[0].x)} ${r1(avenue[0].y)}L${r1(avenue[1].x)} ${r1(avenue[1].y)}`;
    // The main road between this neighbourhood and the next.
    if (i + 2 < edges.length) roads += `M-20 ${r1(bottom.l)}L${r1(width + 20)} ${r1(bottom.r)}`;
  }

  // The river swings from one side to the other all the way down.
  let side = rand() < 0.5;
  let x = side ? width * 0.8 : width * 0.2;
  let river = `M${r1(x)} -40`;
  for (let y = -40; y < height + 40; ) {
    const ny = y + between(RIVER_STEP * 0.8, RIVER_STEP * 1.2);
    side = !side;
    const nx = side ? between(0.65, 0.95) * width : between(0.05, 0.35) * width;
    const my = (y + ny) / 2;
    river += ` C${r1(x)} ${r1(my)} ${r1(nx)} ${r1(my)} ${r1(nx)} ${r1(ny)}`;
    x = nx;
    y = ny;
  }

  // Parks, kept clear of every stop.
  const parks: Park[] = [];
  // Each stop's dot and name as a box: the name sits right of a stop on the left side, left of one
  // on the right, and under one that's across.
  const boxes = stops.map((s) => {
    const w = s.labelWidth ?? 0;
    if (s.leg === 'left') return { x0: s.x - 14, x1: s.x + 24 + w, y0: s.y - 14, y1: s.y + 14 };
    if (s.leg === 'right') return { x0: s.x - 24 - w, x1: s.x + 14, y0: s.y - 14, y1: s.y + 14 };
    if (s.leg === 'across') return { x0: s.x - Math.max(14, w / 2), x1: s.x + Math.max(14, w / 2), y0: s.y - 14, y1: s.y + 48 };
    return { x0: s.x - 14, x1: s.x + 14, y0: s.y - 14, y1: s.y + 14 };
  });
  const near = (p: Park) => boxes.some((b) => p.x < b.x1 + CLEAR && b.x0 - CLEAR < p.x + p.w && p.y < b.y1 + CLEAR && b.y0 - CLEAR < p.y + p.h);
  // About one park per screenful of a phone's width, more on a wide map.
  const want = Math.max(1, Math.round((height / PARK_STEP) * Math.max(1, width / 390)));
  for (let tries = 0; parks.length < want && tries < want * 40; tries++) {
    const w = between(60, 110);
    const h = between(44, 76);
    const p = { x: r1(between(-10, width - w + 10)), y: r1(between(0, Math.max(0, height - h))), w: r1(w), h: r1(h) };
    const overlaps = parks.some((q) => p.x < q.x + q.w + 12 && q.x < p.x + p.w + 12 && p.y < q.y + q.h + 12 && q.y < p.y + p.h + 12);
    if (!near(p) && !overlaps) parks.push(p);
  }

  // Trees in each park: a few per park, in the season's shape.
  let crowns = '';
  let trunks = '';
  for (const p of parks) {
    const n = Math.max(2, Math.round((p.w * p.h) / 1500));
    for (let i = 0; i < n; i++) {
      const tx = between(p.x + 12, p.x + p.w - 12);
      const ty = between(p.y + 22, p.y + p.h - 6);
      const s = between(0.8, 1.1);
      trunks += `M${r1(tx - 1.2 * s)} ${r1(ty - 4 * s)}h${r1(2.4 * s)}v${r1(6 * s)}h${r1(-2.4 * s)}Z`;
      if (season === 'winter') {
        // A pine: two stacked triangles.
        crowns += `M${r1(tx)} ${r1(ty - 20 * s)}L${r1(tx + 6 * s)} ${r1(ty - 9 * s)}L${r1(tx - 6 * s)} ${r1(ty - 9 * s)}Z`;
        crowns += `M${r1(tx)} ${r1(ty - 14 * s)}L${r1(tx + 8 * s)} ${r1(ty - 2 * s)}L${r1(tx - 8 * s)} ${r1(ty - 2 * s)}Z`;
      } else {
        // A round tree of three puffs.
        for (const [dx, dy] of [[-4.5, -8], [4.5, -8.5], [0, -13]]) crowns += circle(tx + dx * s, ty + dy * s, 6 * s);
      }
    }
  }

  // Snow, petals or leaves scattered over the whole map.
  let drift = '';
  if (season !== 'summer') {
    const count = Math.round((width * height) / (season === 'winter' ? 1800 : 3600));
    for (let i = 0; i < count; i++) {
      const dx = between(0, width);
      const dy = between(0, height);
      if (season === 'winter') drift += circle(dx, dy, [1.2, 1.6, 2.1][Math.floor(rand() * 3)]);
      else drift += petal(dx, dy, between(0, Math.PI), season === 'spring' ? 3 : 3.6);
    }
  }

  return { streets, roads, river, parks, crowns, trunks, drift };
}

/** The part of the line through `p` going `d` that lies inside a convex polygon, or null. */
function clip(p: MapPoint, d: MapPoint, poly: readonly MapPoint[]): [MapPoint, MapPoint] | null {
  let lo = -Infinity;
  let hi = Infinity;
  // Which way is inside: the polygon's points are in order, so every edge turns the same way.
  const area = poly.reduce((sum, a, i) => {
    const b = poly[(i + 1) % poly.length];
    return sum + (a.x * b.y - b.x * a.y);
  }, 0);
  const sign = area > 0 ? 1 : -1;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    // The inward normal of edge a→b.
    const n = { x: -(b.y - a.y) * sign, y: (b.x - a.x) * sign };
    const num = n.x * (p.x - a.x) + n.y * (p.y - a.y);
    const den = n.x * d.x + n.y * d.y;
    if (Math.abs(den) < 1e-9) {
      if (num < 0) return null;
      continue;
    }
    const t = -num / den;
    if (den > 0) lo = Math.max(lo, t);
    else hi = Math.min(hi, t);
    if (lo > hi) return null;
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi - lo < 1) return null;
  return [
    { x: p.x + d.x * lo, y: p.y + d.y * lo },
    { x: p.x + d.x * hi, y: p.y + d.y * hi },
  ];
}

function circle(x: number, y: number, r: number) {
  return `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
}

/** A small leaf or petal shape at an angle. */
function petal(x: number, y: number, angle: number, len: number) {
  const ax = Math.cos(angle) * len;
  const ay = Math.sin(angle) * len;
  const bx = -Math.sin(angle) * len * 0.5;
  const by = Math.cos(angle) * len * 0.5;
  return `M${r1(x - ax)} ${r1(y - ay)}Q${r1(x + bx)} ${r1(y + by)} ${r1(x + ax)} ${r1(y + ay)}Q${r1(x - bx)} ${r1(y - by)} ${r1(x - ax)} ${r1(y - ay)}Z`;
}
