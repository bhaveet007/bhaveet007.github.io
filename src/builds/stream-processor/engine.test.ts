import assert from "node:assert/strict";
import { test } from "node:test";
import { batchMatches, batchTotals } from "./batch.ts";
import { act, advance, commit, crash, create, DEFAULTS, END, finished, lag, rerun, runTask, startCheckpoint, step, TASKS, type Config, type State, type Windows } from "./engine.ts";
import { deliver, produce, random, type Event } from "./traffic.ts";

const WINDOWS: Windows[] = [{ kind: "tumbling", size: 20, slide: 20 }, { kind: "sliding", size: 20, slide: 10 }, { kind: "session", size: 6, slide: 0 }];
const rows = (list: { key: string; start: number; end: number; sum: number; count: number }[]) => list.map((r) => `${r.key} ${r.start}-${r.end} ${r.sum}/${r.count}`).sort();

/** What the pipeline should have published, given which events it declared too late. */
function expected(s: State) {
  const w = s.config.windows, late = Object.values(s.store.late), counted = late.filter((l) => l.stage === "count");
  if (w.kind === "session") { const gone = new Set(counted.map((l) => l.ev.id)); return batchTotals(s.traffic.all.filter((e) => !gone.has(e.id)), w); }
  const all = batchTotals(s.traffic.all, w);
  for (const l of counted) for (const [start] of l.missed) { const t = all.find((r) => r.key === l.ev.key && r.start === start)!; t.sum -= l.ev.amount; t.count--; }
  return all.filter((r) => r.count > 0);
}
function check(s: State, label: string) {
  assert.deepEqual(rows(Object.values(s.store.rows)), rows(expected(s)), `${label}: totals`);
  const gone = new Set(Object.values(s.store.late).filter((l) => l.stage === "join").map((l) => l.ev.id));
  assert.deepEqual(Object.keys(s.store.matches).sort(), batchMatches(s.traffic.all.filter((e) => !gone.has(e.id)), s.config.joinWithin).sort(), `${label}: matches`);
  assert.ok(Object.values(s.store.matches).every((n) => n === 1), `${label}: every match published once`);
}

/** Drives tasks one at a time in a random order, so crashes land between any two records, barriers or commits. */
function chaos(seed: number, config: Config, crashes: boolean) {
  const s = create(seed, config), dice = { rng: seed * 7919 + 1 }, roll = (n: number) => Math.floor(random(dice) * n);
  let moves = 0;
  while (!finished(s)) {
    assert.ok(++moves < 400_000, `seed ${seed} got stuck`);
    const r = roll(1000);
    if (r < 12) { s.now++; if (s.now <= config.until) produce(s.traffic, s.now); else s.traffic.held.fill(false); deliver(s.traffic, s.logs, s.now); }
    else if (r < 16) startCheckpoint(s);
    else if (r < 60) { if (s.commitDue) commit(s); }
    else if (r < 63 && crashes && s.seen.crashes.length < 12) crash(s, 0);
    else if (r < 64) { const p = roll(4); s.traffic.held[p] = !s.traffic.held[p] && s.now < config.until; }
    else if (r < 66) s.config = { ...s.config, split: !s.config.split };
    else runTask(s, TASKS[roll(TASKS.length)], 1 + roll(4));
    for (const q of Object.values(s.channels)) assert.ok(q.length <= config.buffer, "a buffer went over its limit");
  }
  return s;
}

const base: Config = { ...DEFAULTS, until: 60, remember: 1000, hotAt: 3, buffer: 3 };
for (const windows of WINDOWS) test(`${windows.kind}: equals the batch answer over 60 seeds with crashes between any two records`, () => {
  let crashes = 0, late = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = chaos(seed, { ...base, windows, lateness: [0, 8, 1000][seed % 3], idleAfter: [0, 6][seed % 2] }, true);
    check(s, `${windows.kind} seed ${seed}`);
    crashes += s.seen.crashes.length; late += Object.keys(s.store.late).length;
    if (seed % 3 === 2) assert.equal(Object.keys(s.store.late).length, 0, "enough lateness loses nothing");
  }
  assert.ok(crashes > 100 && late > 20, `faults really happened: ${crashes} crashes, ${late} late`);
});

test("whole-second runs with crashes, a cut-off partition and a hot card match too", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = create(seed, { ...DEFAULTS, until: 90, split: seed % 2 === 0, windows: WINDOWS[seed % 3], remember: 1000 });
    while (!finished(s)) {
      if (s.now === 10) act(s, { type: "hot", key: "ZOYA" });
      if (s.now === 50) act(s, { type: "hot", key: null });
      if (s.now === 20) act(s, { type: "hold", part: seed % 3, on: true });
      if (s.now === 45) act(s, { type: "hold", part: seed % 3, on: false });
      if (s.now === 15 + seed || s.now === 70) crash(s);
      advance(s);
      assert.ok(s.now < 400, `seed ${seed} never finished`);
    }
    check(s, `seed ${seed}`);
  }
});

test("at-least-once output counts replayed data twice, and the same run in transactions does not", () => {
  const history = [{ at: 47, action: { type: "crash" as const } }];
  const total = (s: State) => Object.values(s.store.rows).reduce((n, r) => n + r.sum, 0);
  let doubled = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const run = (sink: Config["sink"]) => rerun(seed, { ...DEFAULTS, until: 80, lateness: 1000, sink }, history, 200);
    const once = run("once"), more = run("atLeastOnce"), truth = once.traffic.all.reduce((n, e) => n + e.amount, 0);
    assert.equal(total(once), truth);
    assert.ok(total(more) >= truth);
    if (total(more) > truth) doubled++;
  }
  assert.ok(doubled > 10, `${doubled} of 20 runs double counted`);
});

test("a silent partition blocks every window unless it is marked idle", () => {
  const history = [{ at: 20, action: { type: "hold" as const, part: 1, on: true } }];
  const mark = (idleAfter: number) => rerun(4, { ...DEFAULTS, idleAfter }, history, 80).seen.line.at(-1)!.mark;
  assert.ok(mark(0) < 25);
  assert.ok(mark(6) > 60);
});

test("splitting a hot card removes the backlog that backpressure builds up", () => {
  const history = [{ at: 10, action: { type: "hot" as const, key: "ZOYA" } }];
  const waiting = (split: boolean) => { const s = rerun(3, { ...DEFAULTS, split }, history, 90); return [0, 1, 2].reduce((n, p) => n + lag(s, p), 0); };
  assert.ok(waiting(false) > 80, `unsplit ${waiting(false)}`);
  assert.ok(waiting(true) < 15, `split ${waiting(true)}`);
});

test("late but allowed events correct a published row, and too-late ones go to the side output", () => {
  const ev = (id: number, time: number, amount: number): Event => ({ id, kind: "payment", part: 0, key: "ASHA", amount, time });
  const s = create(1, { ...DEFAULTS, idleAfter: 1, lateness: 20 });
  const feed = (e: Event) => { s.traffic.all.push(e); s.logs[0].push({ ev: e, at: s.now }); for (let i = 0; i < 6; i++) for (const id of TASKS) runTask(s, id, 9); startCheckpoint(s); for (let i = 0; i < 4; i++) for (const id of TASKS) runTask(s, id, 9); commit(s); };
  feed(ev(1, 5, 100)); feed(ev(2, 30, 1));
  assert.equal(s.store.rows["ASHA|0|20"].sum, 100);
  feed(ev(3, 6, 50));
  assert.deepEqual(s.store.rows["ASHA|0|20"], { key: "ASHA", start: 0, end: 20, sum: 150, count: 2 });
  assert.equal(s.seen.fate[3], "corrected");
  feed(ev(4, 50, 1)); feed(ev(5, 7, 999));
  assert.equal(s.store.rows["ASHA|0|20"].sum, 150);
  assert.equal(s.store.late["count-5"].ev.amount, 999);
});

test("state is cleaned up, and a repeat that outlives its id is still never counted", () => {
  const s = rerun(9, { ...DEFAULTS, remember: 0, until: 1000 }, [], 400);
  const op = s.tasks.source0.op, first = s.logs[0][0].ev;
  assert.ok(op.role === "source" && Object.keys(op.seen).length < s.logs[0].length / 2);
  assert.ok(Object.values(s.tasks).every((t) => t.op.role !== "total" || t.op.open.length < 60));
  s.logs[0].push({ ev: first, at: s.now });
  const before = structuredClone(s.store.rows);
  for (let i = 0; i < 20; i++) advance(s);
  assert.ok(s.store.late[`count-${first.id}`]);
  for (const id in before) if (before[id].end < 300) assert.deepEqual(s.store.rows[id], before[id]);
});

test("step leaves its input alone and is repeatable", () => {
  const s = rerun(5, DEFAULTS, [], 40), copy = structuredClone(s);
  const a = step(s), b = step(s);
  assert.deepEqual(s, copy); assert.deepEqual(a, b);
  assert.equal(END > 1e6, true);
});
