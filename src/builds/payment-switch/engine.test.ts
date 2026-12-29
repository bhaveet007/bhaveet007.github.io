import assert from "node:assert/strict";
import test from "node:test";
import { chargesFor, crash, create, done, doubleCharged, forge, LEGAL, pay, refund, step, tune, type Mode, type State, type Switch } from "./engine.ts";
import { charge, genuine, provider, refundCharge, roll, sign, TOLERANCE } from "./providers.ts";
import { FINE, reconcile, refundExtras } from "./reconcile.ts";

const quiet = (s: Switch, limit = 200) => { for (let i = 0; i < limit && !s.payments.every(done); i++) s = step(s, 1000); return s; };
const only = (settings: Parameters<typeof provider>[2]) => [provider("solo", "Solo", { latency: 400, failing: 0, losing: 0, ...settings })];
/** A seed whose first payment behaves as asked, found by search so the test does not depend on magic numbers. */
const seedWhere = (ok: (seed: number) => boolean) => { for (let i = 1; ; i++) if (ok(i)) return i; };
const plain = (seed: number) => roll(seed, "declined", "P001") >= 0.06;

/** Random traffic, faults, outages, crashes and refunds. Then every provider recovers and the queue drains. */
function storm(seed: number, mode: Mode, chaos = true) {
  let s = create(seed, mode);
  for (let i = 0; i < 40; i++) {
    const luck = (name: string) => roll(seed, "storm", name, i);
    s = pay(s, 100 * (1 + Math.floor(luck("amount") * 900)));
    const id = s.providers[Math.floor(luck("which") * 3)].id;
    if (luck("tune") < 0.3) s = tune(s, id, { latency: 200 + Math.floor(luck("latency") * 3800), failing: Math.floor(luck("fail") * 60), losing: Math.floor(luck("lose") * 70), outage: luck("outage") < 0.3 });
    if (chaos && luck("crash") < 0.08) s = crash(s);
    const paid = s.payments.find((p) => p.state === "succeeded");
    if (chaos && paid && luck("refund") < 0.2) s = refund(s, paid.id);
    s = step(s, Math.floor(luck("gap") * 1500));
  }
  for (const p of s.providers) s = tune(s, p.id, { outage: false, latency: 300, losing: 5, failing: 5 });
  return quiet(s);
}

test("250 storms: nobody is charged twice and every rupee is explained", () => {
  for (let seed = 1; seed <= 250; seed++) {
    const end = storm(seed, "careful");
    assert.deepEqual(end.alarms, [], `seed ${seed}`); assert.equal(end.counts.blocked, 0, `seed ${seed}`);
    assert.ok(end.payments.every(done), `seed ${seed} left a payment open`);
    for (const p of end.payments) {
      const all = end.providers.flatMap((x) => x.charges.filter((c) => c.payment === p.id));
      assert.equal(all.length, p.state === "failed" ? 0 : 1, `seed ${seed} ${p.id} ${p.state}`);
      assert.equal(chargesFor(end, p.id).length, p.state === "succeeded" ? 1 : 0);
    }
    const { report } = reconcile(step(end, 10_000));
    assert.equal(report.unexplained, 0); assert.ok(report.findings.every((f) => f.verdict === "matched"));
    const messy = reconcile(step(end, 10_000), true).report;
    assert.equal(messy.unexplained, 0); assert.ok(messy.findings.some((f) => !FINE.includes(f.verdict)));
  }
});
test("the naive switch double charges on the same seeds, and reconciliation finds all of it", () => {
  let doubles = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const end = step(storm(seed, "naive", false), 10_000), twice = doubleCharged(end); doubles += twice.length;
    const { state, report } = reconcile(end);
    assert.equal(report.unexplained, 0);
    for (const p of twice) assert.ok(report.findings.some((f) => f.payment === p.id && f.verdict !== "matched"));
    const fixed = refundExtras(state, report); assert.equal(doubleCharged(fixed.state).length, 0); assert.equal(refundExtras(fixed.state, report).returned, 0);
  }
  assert.ok(doubles > 20, `only ${doubles}`);
});
test("the reconciliation file settles payments that are still unknown", () => {
  const seed = seedWhere((n) => plain(n) && roll(n, "where", "P001", 1, "solo") < 0.65 && roll(n, "hook lost", "P001-1", "solo") < 0.3);
  let s = step(pay(create(seed, "careful", only({ losing: 100 })), 5000), 2300);
  assert.equal(s.payments[0].state, "unknown"); assert.equal(s.payments[0].attempts.length, 1);
  s = step(tune(s, "solo", { outage: true }), 40_000); assert.equal(s.payments[0].state, "review");
  const r = reconcile(s); assert.equal(r.state.payments[0].state, "succeeded"); assert.equal(r.report.findings[0].verdict, "settled by file");
});
test("no second attempt starts while the first is unknown, and 'not found' waits until it is final", () => {
  const seed = seedWhere((n) => plain(n) && roll(n, "where", "P001", 1, "solo") >= 0.65);
  let s = pay(create(seed, "careful", only({ losing: 100 })), 5000);
  s = tune(step(s, 2100), "solo", { losing: 0 });
  for (let i = 0; i < 57; i++) { s = step(s, 100); assert.equal(s.payments[0].attempts.length, 1); }
  s = quiet(s); assert.equal(s.payments[0].attempts[0].error, "never arrived"); assert.equal(s.payments[0].state, "succeeded"); assert.equal(chargesFor(s, "P001").length, 1);
});
test("a stray dispatch cannot start a second attempt while one is in flight", () => {
  const s = step(pay(create(seedWhere(plain), "careful"), 100), 5), p = s.payments[0]; assert.equal(p.attempts[0].state, "sent");
  s.events.unshift({ kind: "dispatch", payment: p.id, token: p.token, at: s.now, order: -1 });
  assert.equal(step(s, 1).payments[0].attempts.length, 1);
});
test("a declined card is final, a busy provider is retried", () => {
  const no = quiet(pay(create(seedWhere((n) => !plain(n)), "careful"), 100)); assert.equal(no.payments[0].state, "failed"); assert.equal(no.payments[0].attempts.length, 1);
  const busy = quiet(pay(create(seedWhere(plain), "careful", only({ failing: 100 })), 100)); assert.equal(busy.payments[0].state, "failed"); assert.equal(busy.payments[0].attempts.length, 4);
});
test("an outage opens the breaker and traffic moves elsewhere", () => {
  let s = tune(create(3, "careful"), "north", { outage: true });
  for (let i = 0; i < 30; i++) s = step(pay(s, 100), 300);
  assert.equal(s.providers[0].breaker.state, "open"); s = quiet(s);
  assert.ok(s.payments.filter((p) => p.state === "succeeded").length > 20); assert.equal(s.providers[0].charges.length, 0);
});
test("the sweeper finishes payments orphaned by a crash", () => {
  let s = create(8, "careful"); for (let i = 0; i < 10; i++) s = pay(s, 100);
  s = quiet(crash(step(s, 200))); assert.ok(s.payments.every(done)); assert.ok(s.counts.swept > 0); assert.equal(doubleCharged(s).length, 0);
});
test("webhooks: forged, altered and stale are rejected, repeats are dropped", () => {
  const w = sign("k", { id: "1", provider: "north", type: "charge.succeeded", key: "P001-1", amount: 100, at: 0 });
  assert.ok(genuine("k", w, 10)); assert.ok(!genuine("other", w, 10)); assert.ok(!genuine("k", { ...w, amount: 1 }, 10)); assert.ok(!genuine("k", w, TOLERANCE + 1));
  const s = step(pay(create(seedWhere(plain), "careful"), 100), 5), f = forge(s, "P001"); assert.equal(f.payments[0].state, "processing"); assert.equal(f.counts.forged, 1);
  let many = create(4, "careful"); for (let i = 0; i < 40; i++) many = pay(many, 100); many = step(quiet(many), 20_000);
  assert.ok(many.counts.repeated > 0); assert.ok(many.counts.late > 0);
});
test("providers honour idempotency keys for charges and refunds", () => {
  const p = provider("x", "X"); assert.equal(charge(p, "a", "P", 5, 1), charge(p, "a", "P", 5, 2)); assert.equal(p.charges.length, 1);
  assert.ok(refundCharge(p, "a", "r", 3) && refundCharge(p, "a", "r", 4)); assert.ok(!refundCharge(p, "a", "other", 5)); assert.equal(p.charges[0].refund!.at, 3);
});
test("only legal moves happen, and finished payments stay finished", () => {
  const s = quiet(pay(create(seedWhere((n) => !plain(n)), "careful"), 100)), r = refund(s, "P001"); assert.equal(r.payments[0].state, "failed"); assert.equal(r.counts.blocked, 1);
  assert.deepEqual((Object.keys(LEGAL) as State[]).filter((k) => !LEGAL[k].length), ["failed", "refunded"]);
});
