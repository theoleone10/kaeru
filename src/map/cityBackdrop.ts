/**
 * The faint city behind the Line: a street grid, a few main roads, a river and parks, like the
 * streets under a real subway map. The parks change with the season (cherry trees in spring,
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

const BLOCK = 44; // gap between small streets
const TILT = (-12 * Math.PI) / 180; // the street grid is turned a little, like a real city
const RIVER_STEP = 280; // the river swings from side to side every this many points
const ROAD_STEP = 620; // a main road crosses the map about this often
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

  // Small streets: a grid turned by TILT, clipped to a box a little bigger than the map.
  const cx = width / 2;
  const cy = height / 2;
  const cos = Math.cos(TILT);
  const sin = Math.sin(TILT);
  const turn = (x: number, y: number) => ({ x: cx + (x - cx) * cos - (y - cy) * sin, y: cy + (x - cx) * sin + (y - cy) * cos });
  const reach = Math.hypot(width, height) / 2 + BLOCK;
  let streets = '';
  for (let o = -reach; o <= reach; o += BLOCK) {
    const a = turn(cx + o, cy - reach);
    const b = turn(cx + o, cy + reach);
    const c = turn(cx - reach, cy + o);
    const d = turn(cx + reach, cy + o);
    streets += `M${r1(a.x)} ${r1(a.y)}L${r1(b.x)} ${r1(b.y)}M${r1(c.x)} ${r1(c.y)}L${r1(d.x)} ${r1(d.y)}`;
  }

  // Main roads: one long road down the map, and roads slanting across every so often.
  const top = between(0.4, 0.6) * width;
  let roads = `M${r1(top)} -20L${r1(top + between(-0.3, 0.3) * width)} ${r1(height + 20)}`;
  for (let y = between(120, ROAD_STEP); y < height; y += between(ROAD_STEP * 0.7, ROAD_STEP * 1.3)) {
    const rise = between(-0.6, 0.6) * width;
    roads += `M-20 ${r1(y)}L${r1(width + 20)} ${r1(y + rise)}`;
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
  const want = Math.max(1, Math.round(height / PARK_STEP));
  for (let tries = 0; parks.length < want && tries < want * 24; tries++) {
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
