import { account, balance, balancesOf, transfer, type Expected, type Ledger, type Transfer } from "./engine.ts";

/** Small seeded generator, so a run can be repeated exactly. */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
export type Move = "read" | "commit" | "conflict" | "lost reply" | "repeat" | "refused";
export type Step = { worker: number; move: Move };
export type Race = {
  state: Ledger; steps: Step[];
  /** The same workers in the same order against a plain table of balances, with no versions and no keys. */
  naive: { balances: Record<string, number>; before: number; after: number };
};
type Worker = { job: Transfer; phase: "read" | "write" | "done"; seen: Expected; /** What the naive version read and will write back. */ stale: Record<string, number>; naiveDone: boolean; lost: boolean };

/** Interleaves workers at random between their read and their write. Some replies are lost, so those workers send again. */
export function race(start: Ledger, jobs: Transfer[], seed: number, lostReplies = 0.25): Race {
  const next = random(seed), steps: Step[] = [];
  let state = start;
  const ids = [...new Set(jobs.flatMap((j) => [j.debit, j.credit]))];
  const table: Record<string, number> = Object.fromEntries(ids.map((id) => [id, balancesOf(account(start, id)!, balance(start, id)).posted]));
  const total = () => ids.reduce((sum, id) => sum + table[id], 0), before = total();
  const workers: Worker[] = jobs.map((job) => ({ job, phase: "read", seen: {}, stale: {}, naiveDone: false, lost: false }));
  for (;;) {
    const busy = workers.filter((w) => w.phase !== "done");
    if (!busy.length) break;
    const w = busy[Math.floor(next() * busy.length)], { debit, credit, amount } = w.job;
    const note = (move: Move) => steps.push({ worker: workers.indexOf(w), move });
    if (w.phase === "read") {
      w.seen = { [debit]: balance(state, debit).version, [credit]: balance(state, credit).version };
      if (!w.naiveDone) w.stale = { [debit]: table[debit], [credit]: table[credit] };
      w.phase = "write"; note("read");
      continue;
    }
    const lost = !w.lost && next() < lostReplies;
    w.lost ||= lost;
    if (!w.naiveDone && w.stale[debit] >= amount) { table[debit] = w.stale[debit] - amount; table[credit] = w.stale[credit] + amount; }
    // Without a key, a lost reply looks like a failure, so the naive worker pays again.
    w.naiveDone = !lost;
    const r = transfer(state, w.job, w.seen);
    if (r.ok) {
      state = r.state;
      if (lost) { note("lost reply"); w.phase = "read"; } else { note(r.replayed ? "repeat" : "commit"); w.phase = "done"; }
    } else if (r.code === "conflict") { note("conflict"); w.phase = "read"; }
    else { note("refused"); w.phase = "done"; }
  }
  return { state, steps, naive: { balances: table, before, after: total() } };
}
