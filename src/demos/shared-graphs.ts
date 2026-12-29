import { pop, push } from "./shared-heaps.ts";
export type Method = "bfs" | "dijkstra" | "astar";
/** The cost to enter each cell. Infinity is a wall. */
export type Grid = { w: number; h: number; cost: number[]; start: number; goal: number };
export type Found = { order: number[]; path: number[]; cost: number | null };
type Item = { cell: number; rank: number; left: number };
const before = (a: Item, b: Item) => a.rank < b.rank || (a.rank === b.rank && a.left < b.left);
export function around({ w, h }: Grid, c: number) { const x = c % w, out: number[] = []; if (c >= w) out.push(c - w); if (x < w - 1) out.push(c + 1); if (c < w * (h - 1)) out.push(c + w); if (x > 0) out.push(c - 1); return out; }

export function search(g: Grid, method: Method): Found {
  const from = new Map([[g.start, -1]]), dist = new Map([[g.start, 0]]), done = new Set<number>(), order: number[] = [], queue: Item[] = [];
  // Every step costs at least 1, so the straight grid distance never overestimates. That keeps A* exact.
  const guess = (c: number) => (method === "astar" ? Math.abs((c % g.w) - (g.goal % g.w)) + Math.abs(Math.floor(c / g.w) - Math.floor(g.goal / g.w)) : 0);
  push(queue, { cell: g.start, rank: guess(g.start), left: guess(g.start) }, before);
  let turn = 0;
  while (queue.length) {
    const { cell } = pop(queue, before)!;
    if (done.has(cell)) continue; // an older, dearer entry for a cell already settled
    done.add(cell); order.push(cell);
    if (cell === g.goal) break;
    for (const n of around(g, cell)) {
      if (g.cost[n] === Infinity || done.has(n)) continue;
      const d = dist.get(cell)! + g.cost[n];
      // Breadth-first search ignores cost: the first way in is the only one it considers.
      if (method === "bfs" ? dist.has(n) : d >= (dist.get(n) ?? Infinity)) continue;
      dist.set(n, d); from.set(n, cell);
      push(queue, { cell: n, rank: method === "bfs" ? ++turn : d + guess(n), left: guess(n) }, before);
    }
  }
  if (!done.has(g.goal)) return { order, path: [], cost: null };
  const path: number[] = []; for (let c = g.goal; c !== -1; c = from.get(c)!) path.unshift(c);
  return { order, path, cost: dist.get(g.goal)! };
}
/** "#" wall, "~" mud at cost 5, "S" start, "G" goal. */
export function parse(rows: string[]): Grid { const all = rows.join(""); return { w: rows[0].length, h: rows.length, cost: [...all].map((c) => (c === "#" ? Infinity : c === "~" ? 5 : 1)), start: all.indexOf("S"), goal: all.indexOf("G") }; }
