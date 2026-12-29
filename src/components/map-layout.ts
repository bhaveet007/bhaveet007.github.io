import type { Rail } from "@/builds/types";
import { rails } from "@/content/rails";
/** Geometry of the map, in SVG units. Lines run flat, bend at 45 degrees into a shared trunk, then fan out in a different order. */
export const W = 1240, H = 438, MID = 224, HUB = 620;
const GAP = 79, TRUNK = [566, 674], TRACK = 12, OUT = 900;
const RIGHT: Record<Rail, number> = { money: 1, data: 0, dist: 2, traffic: 4, ai: 3 };
export type Stop<T> = { item: T; x: number; y: number; below: boolean };
export type Track<T> = { rail: Rail; y: number; d: string; stops: Stop<T>[] };
/** A line crowded with more than this many stations is clearer as a list, so the caller shows that instead. */
export const FITS = 4;

const bend = (pts: [number, number][], r = 16) => pts.map(([x, y], i) => {
  if (!i) return `M${x} ${y}`;
  const n = pts[i + 1], p = pts[i - 1];
  if (!n) return `L${x} ${y}`;
  const toward = ([a, b]: [number, number]) => { const l = Math.hypot(a - x, b - y) || 1, k = Math.min(r, l / 2) / l; return `${+(x + (a - x) * k).toFixed(1)} ${+(y + (b - y) * k).toFixed(1)}`; };
  return `L${toward(p)}Q${x} ${y} ${toward(n)}`;
}).join("");

/** Splits a station name over at most two lines of similar length. */
export function wrap(name: string, max = 19): string[] {
  if (name.length <= max) return [name];
  const words = name.split(" ");
  let best = [name], size = Infinity;
  for (let i = 1; i < words.length; i++) { const l = [words.slice(0, i).join(" "), words.slice(i).join(" ")], m = Math.max(...l.map((s) => s.length)); if (m < size) { size = m; best = l; } }
  return best;
}

type Box = [x1: number, y1: number, x2: number, y2: number];
const LINE = 19, CHAR = 8.9;
/** Where a station's label starts, and the space it takes. */
export function label(name: string, x: number, y: number, below: boolean) {
  const lines = wrap(name), top = below ? y + 35 : y - 23 - (lines.length - 1) * LINE, half = (Math.max(...lines.map((l) => l.length)) * CHAR) / 2;
  return { lines, top, box: [x - half, top - 15, x + half, top + (lines.length - 1) * LINE + 5] as Box };
}
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

export function layout<T extends { rail: Rail; name: string }>(items: T[]): Track<T>[] {
  const taken: Box[] = [[HUB - 65, MID - 40, HUB + 65, MID + 85]], dots: [number, number][] = [];
  const lines = rails.map(({ id }, i) => {
    const left = MID + (i - 2) * GAP, trunk = MID + (i - 2) * TRACK, right = MID + (RIGHT[id] - 2) * GAP;
    const a = TRUNK[0] - Math.abs(trunk - left), b = TRUNK[1] + Math.abs(right - trunk);
    const pts: [number, number][] = left === trunk && right === trunk ? [[-OUT, left], [W + OUT, right]] : [[-OUT, left], [a, left], [TRUNK[0], trunk], [TRUNK[1], trunk], [b, right], [W + OUT, right]];
    for (let x = 0; x <= W; x += 12) dots.push([x, x < a ? left : x < TRUNK[0] ? left + Math.sign(trunk - left) * (x - a) : x < TRUNK[1] ? trunk : x < b ? trunk + Math.sign(right - trunk) * (x - TRUNK[1]) : right]);
    return { id, left, right, a, b, d: bend(pts) };
  });
  // Tries nearby spots on both sides of the line and keeps the one whose label covers least of the map.
  const place = (list: T[], from: number, to: number, y: number): Stop<T>[] => list.map((item, i) => {
    const step = (to - from) / list.length, home = from + step * (i + 0.5);
    let best = { x: home, below: false }, least = Infinity;
    for (const below of [false, true]) for (let dx = -step * 0.36; dx <= step * 0.36 + 0.1; dx += step * 0.06) {
      const x = Math.round(home + dx), { box } = label(item.name, x, y, below);
      const cost = taken.reduce((n, t) => n + overlap(box, t), 0) + dots.filter(([p, q]) => p > box[0] - 6 && p < box[2] + 6 && q > box[1] - 6 && q < box[3] + 6).length * 60 + (Math.max(0, -box[0]) + Math.max(0, box[2] - W)) * 200 + (below ? 30 : 0) + Math.abs(dx) * 0.2;
      if (cost < least) { least = cost; best = { x, below }; }
    }
    taken.push(label(item.name, best.x, y, best.below).box, [best.x - 16, y - 16, best.x + 16, y + 16]);
    return { item, y, ...best };
  });
  return lines.map(({ id, left, right, a, b, d }, i) => {
    // Odd stations out go left on one line and right on the next, so neither side of the map fills up first.
    const mine = items.filter((x) => x.rail === id), half = i % 2 ? Math.floor(mine.length / 2) : Math.ceil(mine.length / 2);
    return { rail: id, y: left, d, stops: [...place(mine.slice(0, half), 125, Math.min(a, 540), left), ...place(mine.slice(half), Math.max(b, 740), W, right)] };
  });
}
