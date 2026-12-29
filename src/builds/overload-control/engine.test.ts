import assert from "node:assert/strict";
import { test } from "node:test";
import { ALL, createSim, injectSlowdown, NONE, protect, recent, run, waiting, bulkheadSize, type Config, type Protections, type Sim } from "./engine.ts";
import { admit, allow, BREAKER, breaker, bucket, budget, burn, deposit, draw, firing, percentile, pop, push, record, shared, spend, take, type Timed } from "./primitives.ts";

const near = (got: number, want: number, share: number, what: string) => assert.ok(Math.abs(got - want) <= want * share, `${what}: got ${got.toFixed(3)}, theory says ${want.toFixed(3)}`);
/** A plain queue: no timeouts, no retries and an instant dependency. */
const station = (rate: number, workers: number, localMs: number, seed: number) => run(createSim(seed, { ...NONE, retry: "none" }, { rate, workers, localMs, replicas: 1, depMs: 0, hiccup: 0, clientTimeout: Infinity } as Partial<Config>), 1_500_000);

test("a single worker matches M/M/1 theory and Little's law", () => {
  for (const [rate, seed] of [[50, 1], [70, 2], [80, 3]]) {
    const s = station(rate, 1, 10, seed), rho = rate / 100, minutes = s.now / 1000;
    const L = s.area / s.now, W = s.timeInside / s.left, lambda = s.left / minutes;
    near(W, 10 / (1 - rho), 0.08, "time in system, ms");
    near(L, rho / (1 - rho), 0.08, "number in system");
    near(L, (lambda * W) / 1000, 0.005, "Little's law");
  }
});
test("several workers match the Erlang C waiting time", () => {
  const rate = 160, c = 4, ms = 20, a = (rate * ms) / 1000, rho = a / c, fact = (n: number): number => (n < 2 ? 1 : n * fact(n - 1));
  const top = a ** c / fact(c) / (1 - rho), pWait = top / (Array.from({ length: c }, (_, k) => a ** k / fact(k)).reduce((x, y) => x + y) + top);
  const s = station(rate, c, ms, 5);
  near(s.timeInside / s.left, ms + (pWait * ms) / (c * (1 - rho)), 0.08, "time in system, ms");
});

const outage = (seed: number, on: Protections, end = 60_000) => { const s = run(createSim(seed, on), 10_000); injectSlowdown(s); run(s, 20_000); const during = recent(s); run(s, end); return { s, during, after: recent(s) }; };
test("without protection the outage outlives its cause", () => {
  for (let seed = 1; seed <= 5; seed++) {
    const { after, s } = outage(seed, NONE);
    assert.ok(after.success < 0.05, `seed ${seed} recovered by itself: ${after.success}`);
    assert.ok(after.wasted > 0.9, "workers are busy, but for clients that have gone");
    assert.ok(after.attempts > 3 * s.cfg.rate, "retries are most of the load");
  }
});
test("the retries are what keeps it down", () => { for (let seed = 1; seed <= 3; seed++) assert.ok(outage(seed, { ...NONE, retry: "none" }).after.success > 0.95); });
test("backoff with jitter alone does not end it", () => { for (let seed = 1; seed <= 3; seed++) assert.ok(outage(seed, { ...NONE, retry: "jitter" }).after.success < 0.05); });
test("any one of these is enough to recover", () => {
  for (const k of ["budget", "bounded", "deadline", "shed"] as const) for (let seed = 1; seed <= 3; seed++) assert.ok(outage(seed, { ...NONE, [k]: true }).after.success > 0.95, `${k}, seed ${seed}`);
});
test("a breaker alone is a gamble, and a breaker with a retry budget is not", () => {
  const up = (on: Partial<Protections>) => Array.from({ length: 12 }, (_, i) => outage(i + 1, { ...NONE, ...on }).after.success > 0.95).filter(Boolean).length;
  const alone = up({ breaker: true });
  assert.ok(alone > 0 && alone < 12, `${alone} of 12 recovered`);
  assert.equal(up({ breaker: true, budget: true }), 12);
});
test("with every protection, users barely notice", () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { during, after, s } = outage(seed, ALL);
    assert.ok(during.checkout > 0.97 && after.checkout > 0.97, `checkout, seed ${seed}`);
    assert.ok(after.success > 0.97 && after.budgetLeft > 0.9, `seed ${seed}: ${JSON.stringify(after)}`);
    assert.ok(s.counts.stale > 0, "browsing was served from saved copies");
  }
});
test("bulkheads alone keep checkout working while browsing is down", () => { for (let seed = 1; seed <= 4; seed++) { const { during } = outage(seed, { ...NONE, bulkhead: true }); assert.ok(during.checkout > 0.95 && during.success < 0.6); } });
test("once down, shedding brings it back in seconds and a retry budget alone does not", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const late = (on: Partial<Protections>, wait: number) => { const { s } = outage(seed, NONE, 30_000); protect(s, on); return recent(run(s, 30_000 + wait)).success; };
    assert.ok(late({ shed: true }, 8000) > 0.95);
    assert.ok(late({ budget: true }, 30_000) < 0.05, "the queue is already longer than anyone will wait");
  }
});

test("limits hold at every step, whatever is switched on", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const flag = (i: number) => draw(seed, 99, i) < 0.5;
    const on: Protections = { retry: (["none", "fixed", "jitter"] as const)[Math.floor(draw(seed, 98) * 3)], limit: (["off", "node", "shared"] as const)[Math.floor(draw(seed, 97) * 3)], budget: flag(1), bounded: flag(2), deadline: flag(3), shed: flag(4), bulkhead: flag(5), breaker: flag(6), hedge: flag(7), fallback: flag(8) };
    const s = createSim(seed, on);
    run(s, 3000); injectSlowdown(s, 4000);
    for (let t = 3000; t <= 14_000; t += 50) { run(s, t); check(s, on); }
    s.cfg.rate = 1e-9; run(s, 300_000); // No new traffic: everything must drain.
    assert.equal(s.counts.good + s.counts.bad, s.counts.users, `seed ${seed} lost or double counted a user`);
    assert.equal(s.inside, 0);
  }
});
function check(s: Sim, on: Protections) {
  const c = s.counts;
  assert.ok(c.good + c.bad <= c.users && c.attempts <= c.users * s.cfg.attempts);
  if (on.retry === "none") assert.equal(c.retries, 0);
  if (on.budget) assert.ok(c.retries <= s.retryBudget.cap + s.retryBudget.ratio * c.users + 1e-6, "retry budget");
  assert.ok(c.hedges <= c.calls * 0.05 + 1, "hedge budget");
  if (on.limit !== "off") assert.ok(c.attempts - c.limited <= 30 + (s.cfg.limitRate * s.now) / 1000 + 1, "rate limit");
  let held = 0;
  for (const r of s.replicas) {
    held += waiting(r) + r.slots.filter(Boolean).length;
    if (on.bounded) assert.ok(waiting(r) <= s.cfg.queueLimit, "queue bound");
    if (on.bulkhead) for (const k of ["checkout", "browse"]) assert.ok(r.slots.filter((a) => a?.user.kind === k).length <= bulkheadSize(s), "bulkhead");
  }
  assert.equal(s.inside, held);
  for (const d of Object.values(s.deps)) assert.ok(d.busy >= 0 && d.busy <= s.cfg.depSlots);
}
test("the same seed gives the same run, and both sides see the same users", () => {
  const a = outage(3, ALL).s, b = outage(3, ALL).s, plain = outage(3, NONE).s;
  assert.deepEqual(a.samples, b.samples);
  assert.equal(a.counts.users, plain.counts.users);
});
test("hedging shortens the slowest calls and costs at most 5% more", () => {
  let better = 0;
  for (let seed = 1; seed <= 10; seed++) { const p = (hedge: boolean) => { const s = run(createSim(seed, { ...NONE, retry: "none", hedge }, { rate: 60, clientTimeout: 5000 }), 60_000); return percentile(s.samples.map((x) => x.p99), 0.5); }; if (p(true) < p(false)) better++; }
  assert.ok(better >= 9, `${better} of 10`);
});

test("the breaker opens, tests, and closes or opens again", () => {
  const b = breaker(), fail = (now: number) => record(b, allow(b, now)!, now, false);
  for (let i = 0; i < BREAKER.minCalls - 1; i++) fail(i);
  assert.equal(b.state, "closed");
  const old = allow(b, 20)!;
  fail(20);
  assert.equal(b.state, "open");
  assert.equal(allow(b, 21), null);
  const later = 20 + BREAKER.openMs, probes = Array.from({ length: BREAKER.probes }, () => allow(b, later)!);
  assert.equal(b.state, "half-open");
  assert.equal(allow(b, later), null, "only a few probes at once");
  record(b, old, later, false);
  assert.equal(b.state, "half-open", "a late result from before the trip is ignored");
  record(b, probes[0], later, true); record(b, probes[1], later, false);
  assert.equal(b.state, "open", "one failed probe opens it again");
  const again = later + BREAKER.openMs, ok = Array.from({ length: BREAKER.probes }, () => allow(b, again)!);
  for (const e of ok) record(b, e, again, true);
  assert.equal(b.state, "closed");
});
test("a shared limit never lets more through than one bucket would", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const s = shared(100, 20, 3); let passed = 0, asked = 0;
    for (let t = 0; t < 20_000; t += draw(seed, asked, 1) * 8) { asked++; if (admit(s, draw(seed, asked, 2) < 0.7 ? 0 : draw(seed, asked, 3) < 0.5 ? 1 : 2, t)) passed++; assert.ok(passed <= 20 + (100 * t) / 1000 + 1e-6); }
    assert.ok(passed > 1700, `too strict: ${passed} of about 2020`);
    assert.ok(s.trips < asked, "most requests avoid the shared store when there is room");
  }
});
test("token bucket, retry budget and burn rate", () => {
  const b = bucket(10, 5);
  assert.equal(take(b, 0, 9), 5); assert.equal(take(b, 50), 0); assert.equal(take(b, 100), 1); assert.equal(take(b, 60_000, 99), 5);
  const r = budget(0.1, 2); let paid = 0;
  for (let i = 0; i < 1000; i++) { deposit(r); if (spend(r)) paid++; }
  assert.ok(paid <= 102 && paid >= 99);
  const calm = Array.from({ length: 10 }, () => ({ good: 99, bad: 1 }));
  near(burn(calm, 10), 1, 1e-9, "on budget");
  assert.equal(firing([...calm, { good: 0, bad: 100 }], { long: 10, short: 1, rate: 14.4 }), false, "one bad sample is not enough");
  assert.equal(firing([...calm, { good: 0, bad: 100 }, { good: 0, bad: 100 }], { long: 10, short: 1, rate: 14.4 }), true);
});
test("the event heap returns events in time order, first in first out for ties", () => {
  const h: Timed<number>[] = [], all: Timed<number>[] = [];
  for (let n = 0; n < 2000; n++) { const x = { t: Math.floor(draw(n) * 100), n, e: n }; push(h, x); all.push(x); }
  all.sort((a, b) => a.t - b.t || a.n - b.n);
  assert.deepEqual(all.map(() => pop(h)), all);
});
