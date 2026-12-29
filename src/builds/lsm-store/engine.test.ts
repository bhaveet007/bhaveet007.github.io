import assert from "node:assert/strict";
import { test } from "node:test";
import { append, createDisk, PowerCut, powerCut, sync, type Disk } from "./disk.ts";
import { amplification, compact, createStore, flush, get, open, OPTIONS, put, releaseSnapshot, scan, settle, takeSnapshot, type Options, type Store, type Strategy, type SyncMode } from "./engine.ts";
import { change, createSession, cutPower, restorePower, write } from "./session.ts";
import { bloomOf, crc32, mayContain, seal, unseal } from "./format.ts";

const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const STRATEGIES: Strategy[] = ["levelled", "tiered"];
type Write = { key: string; value: string | null };
const workload = (n: number, keys: number, seed: number): Write[] => { const r = random(seed); return Array.from({ length: n }, (_, i) => ({ key: `k${Math.floor(r() * keys)}`, value: r() < 0.2 ? null : `v${i}` })); };
/** What the store should hold after the first `n` writes. */
const model = (writes: Write[], n: number) => { const m = new Map<string, string>(); for (const w of writes.slice(0, n)) if (w.value === null) m.delete(w.key); else m.set(w.key, w.value); return m; };
const contents = (s: Store, seq?: number) => new Map([...scan(s, "", "\uffff", seq)].map((r) => [r.key, r.value]));
const sorted = (m: Map<string, string>) => [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1));
const small: Partial<Options> = { memtable: 90, table: 120, level1: 260 };

/** Runs the workload until the power goes. Returns how many writes were acknowledged. */
function runUntilCut(disk: Disk, writes: Write[], opts: Partial<Options>) {
  let acked = 0;
  try { const { store } = open(disk, opts); acked = store.seq; for (const w of writes.slice(store.seq)) { put(store, w.key, w.value); acked = store.seq; compact(store); } } catch (e) { if (!(e instanceof PowerCut)) throw e; }
  return acked;
}
function cost(writes: Write[], opts: Partial<Options>) { const d = createDisk(); d.fuse = 1e9; runUntilCut(d, writes, opts); return 1e9 - d.fuse; }

test("power cut at every byte and every disk operation: acknowledged writes survive, nothing is torn", () => {
  const writes = workload(110, 12, 5);
  for (const strategy of STRATEGIES) {
    const opts = { ...small, strategy }, total = cost(writes, opts), rand = random(1);
    assert.ok(total > 5000, `the workload must include flushes and merges, but cost only ${total}`);
    for (let fuse = 0; fuse < total; fuse++) {
      const d = createDisk(); d.fuse = fuse;
      const acked = runUntilCut(d, writes, opts); powerCut(d, rand);
      const { store } = open(d, opts);
      // The write in progress may or may not have made it. Nothing before it may be missing.
      assert.ok(store.seq === acked || store.seq === acked + 1, `fuse ${fuse}: acknowledged ${acked}, recovered ${store.seq}`);
      assert.deepEqual([...contents(store)], sorted(model(writes, store.seq)), `fuse ${fuse}`);
    }
  }
});

test("a second power cut during recovery is also safe, and the store keeps working after it", () => {
  const writes = workload(80, 15, 9);
  for (let seed = 0; seed < 400; seed++) {
    const rand = random(seed), opts = { ...small, strategy: STRATEGIES[seed % 2] }, d = createDisk();
    let acked = 0;
    for (let cuts = 0; cuts < 8; cuts++) { d.fuse = Math.floor(rand() ** 2 * 1500); acked = Math.max(acked, runUntilCut(d, writes, opts)); powerCut(d, rand); }
    assert.ok(runUntilCut(d, writes, opts) >= acked);
    const { store } = open(d, opts); assert.equal(store.seq, 80);
    assert.deepEqual([...contents(store)], sorted(model(writes, 80)));
  }
});

test("without a sync on every write, a cut loses only the newest writes and never leaves a gap", () => {
  const writes = workload(70, 12, 3), worst: Record<string, number> = {};
  for (const mode of ["batch", "never"] as SyncMode[]) for (let seed = 0; seed < 3000; seed++) {
    const rand = random(seed), opts = { ...small, memtable: seed % 2 ? 400 : 200, sync: mode }, d = createDisk(); d.fuse = Math.floor(rand() * 5000);
    const acked = runUntilCut(d, writes, opts); powerCut(d, rand);
    const { store } = open(d, opts); worst[mode] = Math.max(worst[mode] ?? 0, acked - store.seq);
    assert.deepEqual([...contents(store)], sorted(model(writes, store.seq)));
  }
  assert.ok(worst.batch > 0 && worst.batch < 8, `batch lost ${worst.batch}`); assert.ok(worst.never > worst.batch, `never lost ${worst.never}`);
});

test("matches a plain map under random writes, deletes, reads, scans and snapshots", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rand = random(seed), pick = (n: number) => Math.floor(rand() * n), s = createStore({ memtable: 150 + pick(300), table: 200, level1: 500, strategy: STRATEGIES[seed % 2], bloom: seed % 3 > 0 }), truth = new Map<string, string>(), held: { seq: number; copy: Map<string, string> }[] = [];
    for (let i = 0; i < 1200; i++) {
      const key = `k${pick(80)}`, dice = rand();
      if (dice < 0.45) { put(s, key, `v${i}`); truth.set(key, `v${i}`); }
      else if (dice < 0.6) { put(s, key, null); truth.delete(key); }
      else if (dice < 0.85) { assert.equal(get(s, key).value, truth.get(key) ?? null); if (held.length) { const h = held[pick(held.length)]; assert.equal(get(s, key, h.seq).value, h.copy.get(key) ?? null, "snapshot read"); } }
      else if (dice < 0.88) { const [a, b] = [key, `k${pick(80)}`].sort(); assert.deepEqual([...scan(s, a, b)].map((r) => [r.key, r.value]), sorted(truth).filter(([k]) => k >= a && k < b)); }
      else if (dice < 0.9 && held.length < 3) held.push({ seq: takeSnapshot(s), copy: new Map(truth) });
      else if (dice < 0.92 && held.length) releaseSnapshot(s, held.splice(pick(held.length), 1)[0].seq);
      else compact(s);
      if (i % 200 === 0) for (const h of held) assert.deepEqual([...contents(s, h.seq)], sorted(h.copy));
    }
    settle(s); assert.deepEqual([...contents(s)], sorted(truth));
    if (s.opts.strategy === "levelled") for (const a of s.tables) for (const b of s.tables) if (a !== b && a.level > 0 && a.level === b.level) assert.ok(a.max < b.min || b.max < a.min, "files in one level must not overlap");
  }
});

test("deleted data really leaves the disk once nothing needs it", () => {
  for (const strategy of STRATEGIES) {
    const s = createStore({ ...small, strategy });
    for (let i = 0; i < 40; i++) put(s, `k${i}`, "x".repeat(10));
    for (let i = 0; i < 40; i++) put(s, `k${i}`, null);
    flush(s);
    // Push enough new data through that every level is merged.
    for (let i = 0; i < 900; i++) { put(s, `k${i % 40}`, null); settle(s); }
    flush(s); settle(s);
    assert.equal(contents(s).size, 0);
    assert.ok(s.tables.reduce((n, t) => n + t.count, 0) < 60, `${strategy} still holds ${s.tables.reduce((n, t) => n + t.count, 0)} rows`);
  }
});

test("Bloom filters never say no to a stored key, and are rarely wrong about a missing one", () => {
  const keys = Array.from({ length: 2000 }, (_, i) => `k${i}`), bits = bloomOf(keys);
  assert.ok(keys.every((k) => mayContain(bits, k)));
  const wrong = Array.from({ length: 20000 }, (_, i) => mayContain(bits, `m${i}`)).filter(Boolean).length / 20000;
  assert.ok(wrong < 0.02, `false positive rate ${wrong}`);
});

test("filters save disk reads, and levelled merging trades more writing for less space", () => {
  const run = (o: Partial<Options>) => { const s = createStore(o), r = random(2); for (let i = 0; i < 4000; i++) { put(s, `k${String(Math.floor(r() * 500) * 2).padStart(4, "0")}`, "v".repeat(20)); settle(s); } for (let i = 0; i < 500; i++) get(s, `k${String(i * 2 + 1).padStart(4, "0")}`); return amplification(s); };
  const levelled = run({}), tiered = run({ strategy: "tiered" }), bare = run({ bloom: false });
  assert.ok(levelled.read < 0.1 && bare.read > 0.9, JSON.stringify({ levelled, bare }));
  assert.ok(levelled.write > tiered.write && levelled.space < tiered.space, JSON.stringify({ levelled, tiered }));
});

test("damage is reported, never returned as data", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const sealed = seal(Uint8Array.of(1, 2, 3));
  for (let n = 0; n < sealed.length; n++) assert.equal(unseal(sealed.subarray(0, n)), null);
  assert.equal(unseal(new Uint8Array(64)), null);
  const s = createStore(OPTIONS); for (let i = 0; i < 20; i++) put(s, `k${i}`, "value"); flush(s);
  s.disk.files[`table-${s.tables[0].id}`].bytes[30] ^= 1;
  assert.throws(() => get(s, "k0"), /damaged/);
});

test("the disk keeps synced bytes and cuts the rest anywhere", () => {
  const lengths = new Set<number>(), r = random(1);
  for (let i = 0; i < 300; i++) { const d = createDisk(); append(d, "f", Uint8Array.of(1, 2)); sync(d, "f"); append(d, "f", Uint8Array.of(3, 4, 5)); powerCut(d, r); lengths.add(d.files.f.bytes.length); }
  assert.deepEqual([...lengths].sort(), [2, 3, 4, 5]);
});

test("the demo's own check after a power cut passes for every sync mode", () => {
  let s = createSession(1, 300), lost = 0;
  for (let i = 0; i < 150; i++) {
    const mode = (["each", "batch", "never"] as const)[i % 3];
    s = change(s, (x) => { for (const k of STRATEGIES) x.sides[k].store.opts.sync = mode; write(x, 9); cutPower(x); restorePower(x); });
    for (const k of STRATEGIES) { const r = s.report![k]; assert.ok(r.correct); if (mode === "each") assert.equal(r.lost, 0); lost += r.lost; }
  }
  assert.ok(lost > 0);
});
