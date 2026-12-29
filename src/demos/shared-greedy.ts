import { rng } from "./shared-problem-solving.ts";
export type Meeting = { id: string; start: number; end: number; value: number };
export type Goal = "count" | "value";
export const RULES: { name: string; key: (m: Meeting) => number }[] = [{ name: "Finishes first", key: (m) => m.end }, { name: "Starts first", key: (m) => m.start }, { name: "Shortest first", key: (m) => m.end - m.start }, { name: "Highest value first", key: (m) => -m.value }];
const free = (a: Meeting, b: Meeting) => a.end <= b.start || b.end <= a.start;
/** Goes through the meetings in the rule's order and keeps each one that still fits. */
export function greedy(all: Meeting[], key: (m: Meeting) => number): Meeting[] { const kept: Meeting[] = []; for (const m of [...all].sort((a, b) => key(a) - key(b) || a.end - b.end)) if (kept.every((k) => free(k, m))) kept.push(m); return kept; }
export const score = (list: Meeting[], goal: Goal) => (goal === "count" ? list.length : list.reduce((s, m) => s + m.value, 0));
/** Weighted interval scheduling by dynamic programming: for each meeting, the better of taking or leaving it. */
export function best(all: Meeting[], goal: Goal): Meeting[] {
  const list = [...all].sort((a, b) => a.end - b.end), table: Meeting[][] = [[]];
  list.forEach((m, i) => { const fits = list.filter((x) => x.end <= m.start).length, take = [...table[fits], m]; table.push(score(take, goal) > score(table[i], goal) ? take : table[i]); });
  return table.at(-1)!;
}
export const DAY = 24;
/** Times are half-hour slots, so 0 is 08:00 and 24 is 20:00. */
export function randomDay(seed: number): Meeting[] { const r = rng(seed); return Array.from({ length: 9 }, (_, i) => { const len = 2 + Math.floor(r() * 7), start = Math.floor(r() * (DAY - len + 1)); return { id: "ABCDEFGHI"[i], start, end: start + len, value: 1 + Math.floor(r() * 9) }; }); }
const make = (rows: [number, number, number][]): Meeting[] => rows.map(([start, end, value], i) => ({ id: "ABCDEFGHI"[i], start, end, value }));
export const TRAPS = { short: make([[0, 7, 4], [6, 9, 3], [8, 15, 4], [14, 17, 3], [16, 24, 5]]), long: make([[0, 22, 6], [1, 5, 2], [6, 10, 2], [11, 15, 3], [16, 21, 2]]), value: make([[0, 5, 2], [4, 16, 9], [15, 19, 3], [20, 24, 2]]) };
