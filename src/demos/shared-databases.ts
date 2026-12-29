/** A small multi-version store. Every write adds a version; the isolation level decides which versions a transaction may see and when it must abort. */
export const LEVELS = ["uncommitted", "committed", "snapshot", "serializable"] as const;
export type Level = (typeof LEVELS)[number];
type Version = { value: number; by: number; at: number | null };
type Vars = Record<string, number>;
export type Op =
  | { do: "read"; key: string; as: string }
  | { do: "count"; prefix: string; as: string }
  | { do: "write"; key: string; value: (v: Vars) => number | null; says: string }
  | { do: "commit" } | { do: "rollback" };
export type Txn = { at: number; status: "active" | "committed" | "aborted"; snapshot: number | null; reads: string[]; wrote: string[]; vars: Vars };
export type Db = { level: Level; time: number; data: Record<string, Version[]>; txns: Txn[]; log: { by: number; text: string; bad?: boolean }[] };
export type Scenario = { name: string; story: string; init: Vars; txns: Op[][]; order: number[]; broken: (d: Db) => boolean; harm: string };

export const open = (s: Scenario, level: Level): Db => ({ level, time: 0, log: [], data: Object.fromEntries(Object.entries(s.init).map(([k, value]) => [k, [{ value, by: -1, at: 0 }]])), txns: s.txns.map(() => ({ at: 0, status: "active", snapshot: null, reads: [], wrote: [], vars: {} })) });
function visible(d: Db, i: number, key: string) {
  const t = d.txns[i];
  return d.data[key]?.findLast((v) => v.by === i || d.level === "uncommitted" || (v.at !== null && (d.level === "committed" || v.at <= t.snapshot!)))?.value;
}
const writer = (d: Db, i: number, key: string) => d.data[key]?.some((v) => v.at === null && v.by !== i) ?? false;
export const latest = (d: Db, key: string) => d.data[key]?.findLast((v) => v.at !== null)?.value;
/** True when the next step must wait, because another open transaction holds the row's write lock. */
export function waits(d: Db, s: Scenario, i: number) { const op = s.txns[i][d.txns[i].at]; return d.txns[i].status === "active" && op?.do === "write" && op.value(d.txns[i].vars) !== null && writer(d, i, op.key); }

export function step(old: Db, s: Scenario, i: number): Db {
  if (old.txns[i].status !== "active" || waits(old, s, i)) return old;
  const d = structuredClone(old), t = d.txns[i], op = s.txns[i][t.at++];
  const say = (text: string, bad = false) => { d.log.push({ by: i, text, bad }); return d; };
  const abort = (why: string, bad: boolean) => { t.status = "aborted"; for (const k in d.data) d.data[k] = d.data[k].filter((v) => v.by !== i || v.at !== null); return say(why, bad); };
  t.snapshot ??= d.time;
  const changedSince = (key: string) => d.data[key]?.some((v) => v.at !== null && v.at > t.snapshot! && v.by !== i);
  if (op.do === "read") { t.vars[op.as] = visible(d, i, op.key) ?? 0; t.reads.push(op.key); return say(`reads ${op.key} = ${t.vars[op.as]}`); }
  if (op.do === "count") { t.vars[op.as] = Object.keys(d.data).filter((k) => k.startsWith(op.prefix) && (visible(d, i, k) ?? 0) > 0).length; t.reads.push(op.prefix + "*"); return say(`counts ${op.prefix}* = ${t.vars[op.as]}`); }
  if (op.do === "write") {
    const value = op.value(t.vars);
    if (value === null) return say("rule not met, so it writes nothing");
    if ((d.level === "snapshot" || d.level === "serializable") && changedSince(op.key)) return abort(`aborted: ${op.key} changed since its snapshot`, true);
    (d.data[op.key] ??= []).push({ value, by: i, at: null }); t.wrote.push(op.key);
    return say(`writes ${op.key} = ${value}`);
  }
  if (op.do === "rollback") return abort("rolls back", false);
  // A read-only transaction already saw one consistent moment, so only writers need this check.
  if (d.level === "serializable" && t.wrote.length) {
    const stale = t.reads.find((r) => Object.keys(d.data).some((k) => (r.endsWith("*") ? k.startsWith(r.slice(0, -1)) : k === r) && changedSince(k)));
    if (stale) return abort(`aborted: ${stale} changed after it was read`, true);
  }
  d.time++; for (const k of t.wrote) for (const v of d.data[k]) if (v.by === i && v.at === null) v.at = d.time;
  t.status = "committed"; return say("commits");
}
export const finished = (d: Db) => d.txns.every((t) => t.status !== "active");
/** Runs every possible order of steps and counts how many break the scenario's rule. */
export function explore(s: Scenario, level: Level) {
  let orders = 0, broken = 0;
  const walk = (d: Db) => { if (finished(d)) { orders++; if (s.broken(d)) broken++; return; } d.txns.forEach((t, i) => { if (t.status === "active" && !waits(d, s, i)) walk(step(d, s, i)); }); };
  walk(open(s, level)); return { orders, broken };
}
const commit: Op = { do: "commit" };
const sell: Op[] = [{ do: "read", key: "stock", as: "n" }, { do: "write", key: "stock", value: (v) => v.n - 1, says: "write stock = seen - 1" }, commit];
const leave = (who: string): Op[] => [{ do: "count", prefix: "oncall-", as: "n" }, { do: "write", key: `oncall-${who}`, value: (v) => (v.n >= 2 ? 0 : null), says: `if 2 are on call, take ${who} off` }, commit];
export const SCENARIOS: Record<"dirty" | "repeat" | "phantom" | "lost" | "skew", Scenario> = {
  dirty: { name: "Dirty read", story: "T1 writes a balance and then rolls back. T2 reads it.", init: { balance: 900 }, txns: [[{ do: "write", key: "balance", value: () => 0, says: "write balance = 0" }, { do: "rollback" }], [{ do: "read", key: "balance", as: "x" }, commit]], order: [0, 1, 0, 1], broken: (d) => d.txns[1].vars.x === 0, harm: "T2 used a balance that never officially existed" },
  repeat: { name: "Non-repeatable read", story: "T1 reads one price twice. T2 changes it in between.", init: { price: 100 }, txns: [[{ do: "read", key: "price", as: "a" }, { do: "read", key: "price", as: "b" }, commit], [{ do: "write", key: "price", value: () => 120, says: "write price = 120" }, commit]], order: [0, 1, 1, 0, 0], broken: (d) => d.txns[0].vars.a !== d.txns[0].vars.b, harm: "T1 saw two different prices in one transaction" },
  phantom: { name: "Phantom", story: "T1 counts bookings twice. T2 adds one in between.", init: { "booking-1": 1, "booking-2": 1 }, txns: [[{ do: "count", prefix: "booking-", as: "a" }, { do: "count", prefix: "booking-", as: "b" }, commit], [{ do: "write", key: "booking-3", value: () => 1, says: "add booking-3" }, commit]], order: [0, 1, 1, 0, 0], broken: (d) => d.txns[0].vars.a !== d.txns[0].vars.b, harm: "a new row appeared inside T1" },
  lost: { name: "Lost update", story: "Both sell one item from a stock of 10.", init: { stock: 10 }, txns: [sell, sell], order: [0, 1, 0, 0, 1, 1], broken: (d) => latest(d, "stock") !== 10 - d.txns.filter((t) => t.status === "committed").length, harm: "two sales were made but stock fell by one" },
  skew: { name: "Write skew", story: "Asha and Ravi are on call and one must stay. Both ask to leave.", init: { "oncall-asha": 1, "oncall-ravi": 1 }, txns: [leave("asha"), leave("ravi")], order: [0, 1, 0, 1, 0, 1], broken: (d) => latest(d, "oncall-asha") === 0 && latest(d, "oncall-ravi") === 0, harm: "nobody is left on call" },
};
export const describe = (op: Op) => (op.do === "read" ? `read ${op.key}` : op.do === "count" ? `count ${op.prefix}*` : op.do === "write" ? op.says : op.do);
