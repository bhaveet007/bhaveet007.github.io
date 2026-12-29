import assert from "node:assert/strict";
import { test } from "node:test";
import { check, type Op } from "./checker.ts";
import { advance, change, crashNode, createWorld, currentLeader, giveUp, random, restartNode, split, start, startStaleRead, trim, YOU, type World } from "./cluster.ts";
import { crash, createNode, entryAt, lastIndex, receive, restart, termAt, type IO, type Msg, type RaftNode } from "./engine.ts";

const run = (w: World, ticks: number, each?: (w: World) => void) => { for (let i = 0; i < ticks; i++) { advance(w); each?.(w); } };
const until = (w: World, ok: (w: World) => boolean, limit = 3000) => { for (let i = 0; i < limit; i++) { if (ok(w)) return; advance(w); } assert.fail("did not happen in time"); };

/** Watches every tick for the four safety properties in the Raft paper. */
function watcher() {
  const leaders = new Map<number, number>(), committed = new Map<number, string>(), termOf = new Map<number, number>(), states = new Map<number, string>();
  const text = (n: RaftNode, i: number) => JSON.stringify(entryAt(n, i));
  return (w: World) => {
    for (const n of w.nodes) {
      if (!n.up) continue;
      for (let i = n.disk.base.index + 1; i <= n.commit; i++) {
        if (committed.has(i)) assert.equal(text(n, i), committed.get(i), `N${n.id} disagrees about committed entry ${i}`);
        else { committed.set(i, text(n, i)); termOf.set(i, termAt(n, i)!); }
      }
      const state = JSON.stringify([Object.entries(n.data).sort(), Object.entries(n.sessions).sort()]);
      if (states.has(n.commit)) assert.equal(state, states.get(n.commit), "state machine safety"); else states.set(n.commit, state);
      if (n.role !== "leader") continue;
      if (leaders.has(n.disk.term)) { assert.equal(leaders.get(n.disk.term), n.id, "election safety"); continue; }
      leaders.set(n.disk.term, n.id);
      for (const [i, t] of termOf) if (t < n.disk.term && i > n.disk.base.index) assert.equal(text(n, i), committed.get(i), "leader completeness");
    }
    for (const a of w.nodes) for (const b of w.nodes) {
      if (a.id >= b.id) continue;
      let i = Math.min(lastIndex(a), lastIndex(b)), agree = false;
      for (; i > Math.max(a.disk.base.index, b.disk.base.index); i--) {
        if (termAt(a, i) === termAt(b, i)) agree = true;
        if (agree) assert.equal(text(a, i), text(b, i), "log matching");
      }
    }
  };
}
/** Crashes, restarts, splits and heals at random. */
function trouble(w: World, dice: { seed: number }) {
  if (random(dice) > 0.012) return;
  const id = Math.floor(random(dice) * 5), r = random(dice);
  if (r < 0.35) crashNode(w, id); else if (r < 0.7) restartNode(w, id);
  else if (r < 0.88) split(w, w.nodes.map(() => (random(dice) < 0.5 ? 0 : 1))); else split(w, [0, 0, 0, 0, 0]);
}

test("safety and linearizability hold under loss, repeats, splits and crashes", () => {
  let finished = 0, repeats = 0, snapshots = 0, elections = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const w = createWorld(seed, { loss: (seed % 4) * 0.08, repeat: 0.1, maxDelay: 4 + (seed % 3) * 10, snapshotEvery: 5 + (seed % 9) }, ["A", "B", "C", "D"]), dice = { seed: seed * 7919 }, watch = watcher();
    run(w, 1800, (x) => { trouble(x, dice); watch(x); });
    // Once the trouble stops, everyone must agree and every client must get an answer.
    w.nodes.forEach((n) => restartNode(w, n.id)); split(w, [0, 0, 0, 0, 0]); w.clients.forEach((c) => { c.auto = false; });
    until(w, (x) => { watch(x); return x.clients.every((c) => c.op === null) && !!currentLeader(x) && x.nodes.every((n) => n.commit === lastIndex(currentLeader(x)!)); }, 6000);
    for (const n of w.nodes) assert.deepEqual(n.data, w.nodes[0].data);
    const v = check(w.ops); assert.ok(v.ok, `seed ${seed}: ${!v.ok && v.reason}`);
    finished += v.checked; repeats += w.nodes[0].repeats; snapshots += w.nodes.filter((n) => n.disk.snap.index > 0).length; elections += w.nodes[0].disk.term;
  }
  // Guards against a test that passes because nothing happened.
  assert.ok(finished > 4000 && repeats > 50 && snapshots > 500 && elections > 500, JSON.stringify({ finished, repeats, snapshots, elections }));
});

test("unsafe reads are caught by the checker, safe reads are not", () => {
  for (let seed = 1; seed <= 25; seed++) for (const unsafeReads of [true, false]) {
    const w = createWorld(seed, { unsafeReads }, []);
    until(w, (x) => !!currentLeader(x)); start(w, YOU, "put", "x"); until(w, (x) => x.clients[0].op === null);
    startStaleRead(w); until(w, (x) => x.scenario === null);
    const v = check(w.ops); assert.equal(v.ok, !unsafeReads, `seed ${seed}`);
    if (!v.ok) assert.match(v.reason, /^Client You read x and got 1, but client You had already been told that x = 2/);
  }
});

test("a leader does not commit an older term's entry by counting copies", () => {
  const sent: [number, Msg][] = [], io: IO = { now: 500, rand: () => 0, send: (to, m) => sent.push([to, m]), reply: () => {}, unsafeReads: false, snapshotEvery: 99 };
  const n = createNode(0, 5, io), put = { client: "A", seq: 1, key: "x", value: "1" };
  n.disk.term = 3; n.disk.votedFor = 0; n.disk.log = [{ index: 1, term: 2, cmd: put }]; n.role = "candidate"; n.votes = [0];
  for (const from of [1, 2]) receive(n, { type: "vote", term: 3, from, granted: true }, io);
  assert.equal(n.role, "leader");
  for (const from of [1, 2, 3]) receive(n, { type: "append", term: 3, from, ok: true, match: 1, hint: 0, round: 0 }, io);
  assert.equal(n.commit, 0, "the term 2 entry is on four nodes but is not safe yet");
  for (const from of [1, 2]) receive(n, { type: "append", term: 3, from, ok: true, match: 2, hint: 0, round: 0 }, io);
  assert.equal(n.commit, 2); assert.equal(n.data.x, "1");
});

test("no majority means no confirmed writes, and healing finishes them", () => {
  const w = createWorld(4, {}, []); until(w, (x) => !!currentLeader(x));
  for (const id of [0, 1, 2]) crashNode(w, id);
  start(w, YOU, "put", "x"); run(w, 1500); assert.equal(w.ops[0].end, null);
  restartNode(w, 0); until(w, (x) => x.ops[0].end !== null); assert.equal(currentLeader(w)!.data.x, "1");
});

test("a node that was away for a long time catches up from a snapshot", () => {
  const w = createWorld(9, { snapshotEvery: 6 }); until(w, (x) => !!currentLeader(x));
  const away = (currentLeader(w)!.id + 1) % 5; crashNode(w, away);
  until(w, (x) => currentLeader(x)!.disk.base.index > 25); restartNode(w, away);
  let sawSnapshot = false;
  until(w, (x) => { sawSnapshot ||= x.wire.some((m) => m.kind === "peer" && m.to === away && m.msg.type === "snapshot?"); return x.nodes[away].commit > 25; });
  assert.ok(sawSnapshot);
});

test("the same seed gives the same run, and change leaves its input alone", () => {
  const a = createWorld(3, { loss: 0.1 }), b = createWorld(3, { loss: 0.1 }); run(a, 900); run(b, 900); assert.deepEqual(a, b);
  const copy = structuredClone(a); change(a, (w) => run(w, 50)); assert.deepEqual(a, copy);
});

const op = (id: number, client: string, kind: Op["kind"], value: string | null, start: number, end: number | null): Op => ({ id, client, kind, key: "x", value, start, end });
test("the checker accepts overlapping operations and rejects impossible ones", () => {
  assert.ok(check([op(1, "A", "put", "1", 0, 10), op(2, "B", "get", null, 2, 4), op(3, "C", "get", "1", 5, 8)]).ok, "either answer is fine during a write");
  assert.ok(!check([op(1, "A", "put", "1", 0, 10), op(2, "B", "get", "1", 2, 4), op(3, "C", "get", null, 5, 8)]).ok, "a value cannot disappear again");
  assert.ok(check([op(1, "A", "put", "1", 0, null), op(2, "B", "get", null, 5, 6), op(3, "B", "get", "1", 7, 8)]).ok, "an unanswered write may land late");
  assert.ok(!check([op(1, "A", "put", "1", 0, 2), op(2, "A", "put", "2", 3, 4), op(3, "B", "get", "1", 5, 6)]).ok, "a stale read");
  assert.ok(!check([op(1, "B", "get", "9", 5, 6)]).ok, "a value nobody wrote");
  assert.ok(check([op(1, "B", "get", "9", 5, 6)], false).ok, "unless older history was dropped");
});

test("the checker agrees with trying every order", () => {
  const dice = { seed: 11 }, pick = (n: number) => Math.floor(random(dice) * n);
  const brute = (ops: Op[], value: string | null): boolean => !ops.some((o) => o.end !== null) || ops.some((o, i) => !ops.some((p) => p.end !== null && p.end < o.start) && (o.kind === "put" || o.value === value) && brute(ops.toSpliced(i, 1), o.value));
  const seen = { yes: 0, no: 0 };
  for (let i = 0; i < 3000; i++) {
    const ops = Array.from({ length: 5 }, (_, id) => { const s = pick(12), kind = pick(2) ? "put" as const : "get" as const; return op(id, "A", kind, kind === "get" && !pick(4) ? null : String(pick(2)), s, kind === "put" && !pick(5) ? null : s + 1 + pick(8)); });
    const want = brute(ops, null); seen[want ? "yes" : "no"]++; assert.equal(check(ops).ok, want, JSON.stringify(ops));
  }
  assert.ok(seen.yes > 300 && seen.no > 300);
});

test("dropping old history never turns a correct history into a violation", () => {
  let dropped = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const w = createWorld(seed, { loss: 0.05 }); run(w, 2500, (x) => { if (x.now % 700 === 0) giveUp(x, "A"); if (x.ops.length > 40) trim(x, 15); });
    if (!w.whole) dropped++; const v = check(w.ops, w.whole); assert.ok(v.ok);
  }
  assert.ok(dropped > 10);
});

test("a vote is remembered across a crash, so nobody votes twice in one term", () => {
  const votes: boolean[] = [], io: IO = { now: 0, rand: () => 0, send: (_, m) => { if (m.type === "vote") votes.push(m.granted); }, reply: () => {}, unsafeReads: false, snapshotEvery: 99 };
  const n = createNode(0, 5, io), ask = (from: number) => receive(n, { type: "vote?", term: 1, from, lastIndex: 0, lastTerm: 0 }, io);
  ask(1); crash(n); ask(2); restart(n, io); ask(2); ask(1);
  assert.deepEqual(votes, [true, false, true]);
});
