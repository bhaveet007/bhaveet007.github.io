/** What the demo does to the engine: the same traffic to both merge strategies, power cuts, and an honest check afterwards. */
import { PowerCut, powerCut } from "./disk.ts";
import { compact, createStore, get, open, put, scan, settle, type Options, type Recovery, type Store, type Strategy, type Trace } from "./engine.ts";

export type Write = { key: string; value: string | null };
/** The journal is what clients were told was saved. It lives outside the store, so it can be used to check the store. */
export type Side = { store: Store; journal: Write[]; acked: number };
export type Cut = { doing: string; torn: number; acked: number; mode: Options["sync"]; files: { name: string; bytes: number }[] };
export type Report = Recovery & { lost: number; keys: number; correct: boolean };
export type Session = { sides: Record<Strategy, Side>; seed: number; cut: Record<Strategy, Cut> | null; report: Record<Strategy, Report> | null };

export const KEYS = 1000, SIDES: Strategy[] = ["levelled", "tiered"];
export const keyName = (n: number) => `k${String(n).padStart(3, "0")}`;
export const show = (v: string | null) => (v === null ? "not there" : v.replace(/\.+$/, ""));
const both = <T>(f: (k: Strategy) => T): Record<Strategy, T> => ({ levelled: f("levelled"), tiered: f("tiered") });
export function random(s: { seed: number }) {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** Only even keys are ever written, so an odd key is a sure way to look for something that is not there. */
function nextWrite(s: Session, n: number): Write { const key = keyName(Math.floor(random(s) * (KEYS / 2)) * 2); return { key, value: random(s) < 0.1 ? null : `v${n}`.padEnd(24, ".") }; }
function apply(side: Side, w: Write) { side.journal.push(w); put(side.store, w.key, w.value); side.acked = side.store.seq; }

export function createSession(seed: number, writes: number): Session {
  const s: Session = { sides: both((strategy) => ({ store: createStore({ strategy }), journal: [], acked: 0 })), seed, cut: null, report: null };
  write(s, writes, true); lookups(s, 200);
  return s;
}
/** `tidy` finishes all merging at once. Otherwise one merge is done, so each can be seen. */
export function write(s: Session, count: number, tidy = false) {
  s.report = null;
  for (let i = 0; i < count; i++) { const w = nextWrite(s, s.sides.levelled.journal.length + 1); for (const k of SIDES) { apply(s.sides[k], w); if (tidy) settle(s.sides[k].store); } }
  if (!tidy) for (const k of SIDES) compact(s.sides[k].store);
}
/** Background reads, half of them for keys that do not exist. */
export function lookups(s: Session, count: number) { for (let i = 0; i < count; i++) { const key = keyName(Math.floor(random(s) * KEYS)); for (const k of SIDES) get(s.sides[k].store, key); } }

/** Keeps writing until the power goes at a random byte, so the cut lands in the middle of whatever the disk was doing. */
export function cutPower(s: Session) {
  s.report = null;
  s.cut = both((k) => {
    const side = s.sides[k], { store } = side, own = { ...s };
    // Some traffic first, so repeated cuts do not keep hitting the same moment.
    for (let i = Math.floor(random(own) * 25); i > 0; i--) { apply(side, nextWrite(own, side.journal.length + 1)); compact(store); }
    // Merges write far more bytes than the log does, so an even spread would almost never hit the log.
    store.disk.fuse = Math.floor(random(own) * (random(own) < 0.65 ? 1000 : 4000));
    try { for (;;) { apply(side, nextWrite(own, side.journal.length + 1)); compact(store); } } catch (e) { if (!(e instanceof PowerCut)) throw e; }
    const { torn } = powerCut(store.disk, () => random(own));
    return { doing: store.disk.doing, torn, acked: side.acked, mode: store.opts.sync, files: Object.entries(store.disk.files).map(([name, f]) => ({ name, bytes: f.bytes.length })) };
  });
  random(s);
}
export function restorePower(s: Session) {
  s.report = both((k) => {
    const side = s.sides[k], { stats, opts } = side.store, { store, recovery } = open(side.store.disk, opts);
    side.store = { ...store, stats }; side.journal.length = store.seq;
    const expected = new Map<string, string | null>(); for (const w of side.journal) expected.set(w.key, w.value);
    const want = [...expected].filter(([, v]) => v !== null).sort((a, b) => (a[0] < b[0] ? -1 : 1)), have = [...scan(store)];
    const lost = Math.max(0, side.acked - store.seq); side.acked = store.seq;
    return { ...recovery, lost, keys: have.length, correct: want.length === have.length && want.every(([key, v], i) => have[i].key === key && have[i].value === v) };
  });
  s.cut = null;
}
export type Found = { key: string; now: Trace; then: Trace | null } | { from: string; rows: { key: string; value: string }[]; tables: number[] };
export function look(s: Session, k: Strategy, key: string): Found { const { store } = s.sides[k], snap = store.snapshots[0]; return { key, now: get(store, key), then: snap === undefined ? null : get(store, key, snap) }; }
export function lookRange(s: Session, k: Strategy, from: number, span: number): Found {
  const { store } = s.sides[k], a = keyName(from), b = from + span >= KEYS ? "l" : keyName(from + span);
  return { from: a, rows: [...scan(store, a, b)], tables: store.tables.filter((t) => t.max >= a && t.min < b).map((t) => t.id) };
}
/** Copies the session, changes the copy, and returns it. The journal holds plain values that never change, so a shallow copy is enough. */
export function change(s: Session, fn: (s: Session) => void): Session {
  const next: Session = { ...s, sides: both((k) => ({ ...s.sides[k], store: structuredClone(s.sides[k].store), journal: [...s.sides[k].journal] })) };
  fn(next);
  return next;
}
