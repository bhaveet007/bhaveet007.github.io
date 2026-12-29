export type Mode = "none" | "lock" | "cas";
export type Thread = { at: number; seen: number | null; next: number | null; retries: number };
export type World = { mode: Mode; value: number; owner: number | null; threads: [Thread, Thread]; log: string[] };
export const NAMES = ["A", "B"];
/** Each thread adds one to a shared counter. These are the separate steps the machine really takes. */
export const PROGRAMS: Record<Mode, string[]> = {
  none: ["read counter", "add 1", "write counter"],
  lock: ["take the lock", "read counter", "add 1", "write counter", "release the lock"],
  cas: ["read counter", "add 1", "write if unchanged"],
};
const fresh = (): Thread => ({ at: 0, seen: null, next: null, retries: 0 });
export const start = (mode: Mode): World => ({ mode, value: 0, owner: null, threads: [fresh(), fresh()], log: [] });
export const done = (w: World, i: number) => w.threads[i].at >= PROGRAMS[w.mode].length;
export const blocked = (w: World, i: number) => w.mode === "lock" && w.threads[i].at === 0 && w.owner !== null;
export const finished = (w: World) => done(w, 0) && done(w, 1);
export function step(w: World, i: number): World {
  if (done(w, i) || blocked(w, i)) return w;
  const t = { ...w.threads[i], at: w.threads[i].at + 1 }, op = PROGRAMS[w.mode][w.threads[i].at], n = { ...w }; let said = "";
  if (op === "take the lock") { n.owner = i; said = "takes the lock"; }
  else if (op === "release the lock") { n.owner = null; said = "releases the lock"; }
  else if (op === "read counter") { t.seen = w.value; said = `reads ${w.value}`; }
  else if (op === "add 1") { t.next = t.seen! + 1; said = `works out ${t.next}`; }
  else if (op === "write counter") { n.value = t.next!; said = `writes ${t.next}`; }
  // Compare and write happen as one indivisible step, which is what the processor instruction provides.
  else if (w.value === t.seen) { n.value = t.next!; said = `sees ${t.seen} unchanged and writes ${t.next}`; }
  else { said = `expected ${t.seen} but found ${w.value}, so it starts again`; t.at = 0; t.seen = t.next = null; t.retries++; }
  n.threads = i === 0 ? [t, w.threads[1]] : [w.threads[0], t]; n.log = [...w.log, `${NAMES[i]} ${said}`];
  return n;
}
/** Plays every possible order of steps and counts how many end with the right total. */
export function explore(mode: Mode) {
  const tally = { orders: 0, right: 0 };
  const walk = (w: World) => { if (finished(w)) { tally.orders++; if (w.value === 2) tally.right++; return; } for (const i of [0, 1]) if (!done(w, i) && !blocked(w, i)) walk(step(w, i)); };
  walk(start(mode)); return tally;
}
export const play = (mode: Mode, order: string) => [...order].reduce((w, c) => step(w, NAMES.indexOf(c)), start(mode));
