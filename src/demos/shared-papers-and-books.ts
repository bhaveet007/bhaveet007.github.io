export type Point = { p: number; at: number };
export type Message = { from: Point; to: Point };
export type Stamp = { lamport: number; vector: number[] };
export const PROCESSES = 3, SLOTS = 5;
export const same = (a: Point, b: Point) => a.p === b.p && a.at === b.at;
/** Stamps every event. Messages always go to a later column, so working column by column sees each send before its receipt. */
export function stamp(messages: Message[]): Stamp[][] {
  const grid: Stamp[][] = Array.from({ length: PROCESSES }, () => []);
  for (let at = 0; at < SLOTS; at++) for (let p = 0; p < PROCESSES; p++) {
    const before = grid[p][at - 1] ?? { lamport: 0, vector: Array<number>(PROCESSES).fill(0) }, m = messages.find((m) => same(m.to, { p, at })), sent = m && grid[m.from.p][m.from.at];
    const vector = before.vector.map((n, i) => Math.max(n, sent?.vector[i] ?? 0)); vector[p]++;
    grid[p][at] = { lamport: Math.max(before.lamport, sent?.lamport ?? 0) + 1, vector };
  }
  return grid;
}
export type Relation = "before" | "after" | "concurrent" | "same";
export function compare(a: number[], b: number[]): Relation {
  const le = a.every((n, i) => n <= b[i]), ge = a.every((n, i) => n >= b[i]);
  return le && ge ? "same" : le ? "before" : ge ? "after" : "concurrent";
}
/** Follows arrows forwards. Slower than clocks and used to check them. */
export function reaches(messages: Message[], a: Point, b: Point): boolean {
  if (same(a, b)) return true;
  if (a.at >= SLOTS) return false;
  return reaches(messages, { p: a.p, at: a.at + 1 }, b) || messages.some((m) => same(m.from, a) && reaches(messages, m.to, b));
}
export const canSend = (messages: Message[], a: Point, b: Point) => a.p !== b.p && a.at < b.at && !messages.some((m) => same(m.to, b));
