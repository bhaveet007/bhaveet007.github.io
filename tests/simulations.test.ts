import test from "node:test";
import assert from "node:assert/strict";
import * as loop from "../src/simulations/event-loop.ts";
import * as pool from "../src/simulations/worker-pool.ts";
import * as kafka from "../src/simulations/kafka.ts";
import * as cache from "../src/simulations/cache.ts";
import * as tx from "../src/simulations/transaction.ts";
import * as ops from "../src/simulations/observability.ts";
import * as ai from "../src/simulations/agents.ts";

for (const p of loop.PROGRAMS) test(`event loop matches the real engine: ${p.id}`, async () => {
  const real: string[] = [];
  new Function("console", p.code)({ log: (s: string) => real.push(s) });
  await new Promise((r) => setTimeout(r, 30));
  const frames = loop.run(p.ops);
  assert.deepEqual(frames.at(-1)!.out, real);
  const lines = p.code.split("\n");
  for (const f of frames) if (f.line) assert.match(lines[f.line - 1], /console|setTimeout|Promise/);
});
test("worker pool runs every job once and more workers are never slower", () => {
  let before = Infinity;
  for (const n of [1, 2, 4, 8]) {
    let p = pool.create(n, 20);
    while (!pool.finished(p)) { p = pool.tick(p); assert.ok(p.channel.length <= p.cap); }
    assert.deepEqual([...p.done].sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1));
    assert.ok(p.t <= before); before = p.t;
  }
});
test("unsynchronised counters lose updates", () => { assert.equal(pool.counter(4, 250, true), 1000); assert.ok(pool.counter(4, 250, false) < 1000); });

const drain = (c: kafka.Cluster, n = 200) => { for (let i = 0; i < n; i++) c = kafka.tick(c); return c; };
const keys = Array.from({ length: 12 }, (_, i) => `ACC-${i}`);
test("kafka delivers every event once downstream, keeping order per key", () => {
  let c = kafka.publish(kafka.create(), 0, [...keys, ...keys]);
  c = drain(c);
  assert.equal(c.notified, 24); assert.equal(c.duplicates, 0);
  for (const log of c.logs[2]) for (const k of keys) { const ids = log.filter((m) => m.key === k).map((m) => m.id); assert.deepEqual(ids, [...ids].sort((a, b) => a - b)); }
});
test("a crash redelivers but idempotency keeps the effect single", () => {
  let c = kafka.publish(kafka.create(), 0, keys);
  const owner = kafka.owners(c.consumers[0]).find((_, p) => c.logs[0][p].length)!;
  c = drain(kafka.setConsumer(c, 0, owner, "down"));
  assert.equal(c.notified, 12); assert.equal(c.duplicates, 1); assert.equal(kafka.lag(c, 0), 0);
});
test("pausing builds lag, replay is skipped safely, poison goes to the DLQ", () => {
  let c = kafka.create();
  for (const w of [0, 1, 2]) c = kafka.setConsumer(c, 0, w, "paused");
  c = drain(kafka.publish(c, 0, keys)); assert.equal(kafka.lag(c, 0), 12);
  for (const w of [0, 1, 2]) c = kafka.setConsumer(c, 0, w, "up");
  c = drain(kafka.publish(c, 0, ["BAD"], true)); assert.equal(c.dlq.length, 1); assert.equal(c.notified, 12);
  c = drain(kafka.replay(c, 0)); assert.equal(c.notified, 12); assert.equal(c.duplicates, 12); assert.equal(c.dlq.length, 1);
});
test("cache: miss, hit, expiry, staleness and stampede", () => {
  let c = cache.read(cache.create(10)); assert.equal(c.last!.from, "PostgreSQL");
  c = cache.read(c); assert.equal(c.last!.from, "Redis"); assert.equal(c.dbReads, 1);
  assert.equal(cache.read(cache.write(c, "none")).last!.stale, true);
  for (const m of ["invalidate", "through"] as const) assert.equal(cache.read(cache.write(c, m)).last!.stale, false);
  c = cache.advance(c, 10); assert.equal(cache.live(c), null);
  assert.equal(cache.stampede(c, 50, false).dbReads - c.dbReads, 50); assert.equal(cache.stampede(c, 50, true).dbReads - c.dbReads, 1);
});
test("money is conserved unless there is no transaction", () => {
  const end = (t: tx.Tx) => { while (!tx.over(t)) t = tx.advance(t); return t; };
  assert.deepEqual(end(tx.create(true)).saved, { A: 8000, B: 7000 });
  assert.deepEqual(end(tx.create(true, true)).saved, tx.START);
  assert.equal(tx.total(end(tx.create(false, true)).saved), 13000);
  let t = tx.advance(tx.advance(tx.create(true))); assert.deepEqual(t.saved, tx.START);
});
test("incidents raise an alert and recovery clears it", () => {
  let o = ops.create(); assert.equal(o.alert, false);
  for (const i of ["latency", "connections", "errors"] as const) { let x = o; for (let n = 0; n < 15; n++) x = ops.tick(x, i); assert.equal(x.alert, true, i); for (let n = 0; n < 25; n++) x = ops.tick(x, "none"); assert.equal(x.alert, false, i); }
  let b = o; for (let n = 0; n < 15; n++) b = ops.tick(b, "backlog"); assert.ok(b.samples.at(-1)!.lag > 5000);
});
test("agent run passes 11 gates, with and without a defect", () => {
  assert.equal(ai.GATES.length, 11);
  for (const d of [true, false]) assert.equal(ai.run(d, false).at(-1)!.passed, 11);
  assert.ok(ai.run(true, false).length > ai.run(false, false).length); assert.ok(ai.run(false, true).at(-1)!.tokens < ai.run(false, false).at(-1)!.tokens);
  assert.deepEqual([...ai.related("a1")].sort(), ["a1", "f1", "f2", "p1", "r1", "t1"]);
});
