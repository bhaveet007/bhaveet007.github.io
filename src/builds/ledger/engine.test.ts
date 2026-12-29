import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import test from "node:test";
import { CHART, funded } from "./chart.ts";
import { account, advance, audit, balance, balancesOf, capture, crash, enqueue, exchange, flush, hold, postLines, rebuild, reverse, tamper, transfer, trialBalance, verifyChain, voidHold, type Ledger, type Result, type Transfer } from "./engine.ts";
import { convert, format, parse, type Rate } from "./money.ts";
import { race, random } from "./race.ts";
import { hmac, sha256 } from "./sha256.ts";

const RATE: Rate = { from: "INR", to: "USD", price: "83.27", source: "test", at: 0 };
const pay = (key: string, debit: string, credit: string, amount: number): Transfer => ({ key, debit, credit, amount, note: "" });
const must = (r: Result) => { assert.ok(r.ok, r.ok ? "" : r.why); return r.state; };
const refused = (r: Result, code: string) => assert.equal(r.ok ? "accepted" : r.code, code);
const see = (s: Ledger, id: string) => balancesOf(account(s, id)!, balance(s, id));
const derived = (s: Ledger) => [s.balances, s.keys, s.holds, s.reversed];

function sound(s: Ledger) {
  const a = audit(s);
  assert.equal(a.chain, null); assert.deepEqual(a.drift, []);
  assert.ok(a.trial.every((t) => t.balanced));
  for (const x of CHART) if (!x.mayOverdraw) assert.ok(see(s, x.id).available >= 0, `${x.id} overdrawn`);
  assert.deepEqual(derived(rebuild(crash(s))), derived(s));
}

test("sha256 and hmac agree with node", () => {
  for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000]) {
    const text = "₹x".repeat(n).slice(0, n);
    assert.equal(sha256(text), createHash("sha256").update(text).digest("hex"));
    assert.equal(hmac(text, `m${text}`), createHmac("sha256", text).update(`m${text}`).digest("hex"));
  }
});
test("money is parsed and printed exactly, per currency", () => {
  assert.equal(parse("12.5", "INR"), 1250); assert.equal(parse("0.1", "USD"), 10); assert.equal(parse("7", "JPY"), 7);
  for (const bad of ["1.234", "-1", "1e3", "", "99999999999999999"]) assert.equal(parse(bad, "INR"), null);
  assert.equal(parse("1.5", "JPY"), null);
  assert.equal(format(-123456789, "INR"), "-₹1,234,567.89"); assert.equal(format(5, "USD"), "$0.05"); assert.equal(format(1200, "JPY"), "¥1,200");
});
test("conversion never loses or invents a minor unit", () => {
  assert.deepEqual(convert(100_000, RATE), { received: 1200, cost: 99_924, residue: 76 });
  assert.deepEqual(convert(10_000, { ...RATE, to: "JPY", price: "0.57" }), { received: 175, cost: 9975, residue: 25 });
  const next = random(5);
  for (let i = 0; i < 2000; i++) {
    const amount = 1 + Math.floor(next() * 1e9), c = convert(amount, RATE);
    assert.equal(c.cost + c.residue, amount); assert.ok(c.residue >= 0 && c.residue <= 84);
  }
});
test("a repeated key posts once, and a different body under it is refused", () => {
  const first = must(transfer(funded(), pay("k", "asha", "ravi", 100))), again = transfer(first, pay("k", "asha", "ravi", 100));
  assert.ok(again.ok && again.replayed); assert.equal(again.state.journal.length, first.journal.length);
  refused(transfer(first, pay("k", "asha", "ravi", 101)), "key-reused");
  refused(hold(first, pay("k", "asha", "ravi", 100), 60), "key-reused");
  const back = rebuild(crash(first)), late = transfer(back, pay("k", "asha", "ravi", 100));
  assert.ok(late.ok && late.replayed, "keys must survive a crash");
});
test("a decision based on an old read is refused, and works after reading again", () => {
  const s = funded(), seen = { asha: balance(s, "asha").version }, moved = must(transfer(s, pay("first", "asha", "ravi", 100)));
  refused(transfer(moved, pay("second", "asha", "ravi", 100), seen), "conflict");
  must(transfer(moved, pay("second", "asha", "ravi", 100), { asha: balance(moved, "asha").version }));
});
test("bad entries are refused without a trace", () => {
  const s = funded();
  refused(transfer(s, pay("a", "asha", "ravi", 1.5)), "invalid"); refused(transfer(s, pay("a", "asha", "ravi", -5)), "invalid");
  refused(transfer(s, pay("a", "asha", "nobody", 5)), "invalid"); refused(transfer(s, pay("a", "asha", "meera", 5)), "invalid");
  refused(transfer(s, pay("a", "asha", "ravi", 500_001)), "insufficient-funds");
  refused(postLines(s, { key: "a", note: "", lines: [{ account: "asha", side: "debit", amount: 10 }, { account: "shop", side: "credit", amount: 9 }] }), "invalid");
});
test("holds reserve, capture in part, void and expire", () => {
  let s = must(hold(funded(), pay("h", "asha", "shop", 400_000), 60)); const seq = s.journal.length;
  assert.deepEqual(see(s, "asha"), { posted: 500_000, pending: 100_000, available: 100_000 });
  assert.deepEqual(see(s, "shop"), { posted: 0, pending: 400_000, available: 0 });
  refused(transfer(s, pay("t", "asha", "ravi", 100_001)), "insufficient-funds");
  refused(capture(s, { key: "c", hold: seq, amount: 400_001 }), "invalid");
  const done = must(capture(s, { key: "c", hold: seq, amount: 250_000 }));
  assert.deepEqual(see(done, "asha"), { posted: 250_000, pending: 250_000, available: 250_000 }); sound(done);
  refused(voidHold(done, { key: "v", hold: seq }), "hold-closed");
  const gone = must(voidHold(s, { key: "v", hold: seq })); assert.equal(see(gone, "asha").available, 500_000); sound(gone);
  refused(capture({ ...s, now: s.now + 60 }, { key: "c", hold: seq }), "hold-closed");
  s = advance(s, 60); assert.equal(see(s, "asha").available, 500_000); assert.equal(s.holds.get(seq)!.status, "expired"); sound(s);
});
test("currency exchange balances each currency and books the residue", () => {
  const s = must(exchange(funded(), pay("x", "asha", "meera", 100_000), RATE));
  assert.equal(see(s, "meera").posted, 41_200); assert.equal(see(s, "round-INR").posted, 76); sound(s);
  refused(exchange(s, pay("y", "ravi", "asha", 100), RATE), "invalid");
});
test("a reversal restores balances, keeps the original, and happens once", () => {
  const before = must(exchange(funded(), pay("x", "asha", "meera", 100_000), RATE)), seq = before.journal.length, original = structuredClone(before.journal[seq - 1]);
  const s = must(reverse(before, { key: "r", seq, why: "" }));
  assert.equal(see(s, "asha").posted, 500_000); assert.equal(see(s, "meera").posted, 40_000); assert.deepEqual(s.journal[seq - 1], original);
  refused(reverse(s, { key: "r2", seq, why: "" }), "not-reversible"); refused(reverse(s, { key: "r3", seq: seq + 1, why: "" }), "not-reversible"); sound(s);
});
test("a batch writes the busy account once and refuses only what it must", () => {
  let s = funded(); const v = balance(s, "shop").version;
  for (let i = 0; i < 20; i++) s = enqueue(s, pay(`b${i}`, i % 2 ? "asha" : "ravi", "shop", i === 7 ? 9_000_000 : 1000));
  assert.equal(enqueue(s, pay("b1", "asha", "shop", 1000)).queue.length, 20);
  const f = flush(s); assert.equal(f.accepted, 19); assert.deepEqual(f.refused.map((r) => r.key), ["b7"]);
  assert.equal(balance(f.state, "shop").version, v + 1); assert.equal(see(f.state, "shop").posted, 19_000);
  const again = transfer(f.state, pay("b1", "asha", "shop", 1000)); assert.ok(again.ok && again.replayed); sound(f.state);
});
test("every way of tampering with any entry is caught and located", () => {
  let s = funded(); for (let i = 0; i < 12; i++) s = must(transfer(s, pay(`t${i}`, "asha", "ravi", 100 + i)));
  for (let seq = 1; seq <= s.journal.length; seq++) {
    const edit = audit(tamper(s, seq, "edit")); assert.equal(edit.chain?.from, seq); assert.ok(edit.trial.every((t) => t.balanced), "the trial balance alone is fooled");
    for (const how of ["rehash", "rewrite"] as const) { const d = audit(tamper(s, seq, how)).chain; assert.ok(d && d.from <= seq && d.to >= seq, `${how} ${seq}`); }
  }
  assert.equal(verifyChain(s.journal.filter((e) => e.seq !== 5), s.anchors)?.from, 5);
  assert.equal(verifyChain(s.journal.slice(0, 10), s.anchors)?.to, 12);
});
test("racing workers pay exactly once each, while the plain table drifts", () => {
  let drifted = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const start = funded(), jobs = Array.from({ length: 8 }, (_, i) => pay(`w${i}`, ["asha", "ravi", "zoya"][i % 3], "shop", 1000 * (i + 1)));
    const r = race(start, jobs, seed);
    assert.equal(see(r.state, "shop").posted, 36_000); assert.equal(r.state.journal.length, start.journal.length + 8); sound(r.state);
    if (r.naive.balances.shop !== 36_000 || r.naive.after !== r.naive.before) drifted++;
    assert.deepEqual(race(start, jobs, seed).steps, r.steps);
  }
  assert.ok(drifted > 100, `only ${drifted} runs drifted`);
});
test("300 random histories with retries, reused keys and crashes stay sound", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const next = random(seed), pick = <T,>(xs: T[]) => xs[Math.floor(next() * xs.length)], people = ["asha", "ravi", "zoya", "shop"];
    let s = funded(); const sent: ((l: Ledger) => Result)[] = [];
    for (let i = 0; i < 40; i++) {
      const t = pay(`k${i}`, pick(people), pick(people), 1 + Math.floor(next() * 200_000)), roll = next(), seq = 1 + Math.floor(next() * s.journal.length);
      const op: (l: Ledger) => Result = roll < 0.3 ? (l) => transfer(l, t) : roll < 0.5 ? (l) => hold(l, t, 30) : roll < 0.62 ? (l) => capture(l, { key: t.key, hold: seq }) : roll < 0.7 ? (l) => voidHold(l, { key: t.key, hold: seq })
        : roll < 0.85 ? (l) => exchange(l, { ...t, credit: "meera" }, RATE) : (l) => reverse(l, { key: t.key, seq, why: "" });
      const r = op(s); s = r.state; if (r.ok) sent.push(op);
      if (next() < 0.3 && sent.length) { const n = s.journal.length, again = pick(sent)(s); assert.ok(again.ok && again.replayed); assert.equal(again.state.journal.length, n); }
      if (next() < 0.2) s = enqueue(s, pay(`q${i}`, pick(people), "shop", 500));
      if (next() < 0.1) s = flush(s).state;
      if (next() < 0.1) s = rebuild(crash(s));
      s = advance(s, Math.floor(next() * 10));
    }
    sound(s); assert.ok(trialBalance(s).every((t) => t.balanced));
  }
});
