import assert from "node:assert/strict";
import { test } from "node:test";
import { MACHINES, QUOTA, RACKS, SERVICES, type ServiceName } from "./catalog.ts";
import { act, advance, create, floorOf, NAMES, random, refuse, rerun, RULES, settled, step, usage, victims, type Action, type State, type Strategy } from "./engine.ts";

const STRATEGIES: Strategy[] = ["pack", "balanced", "spread"], SEEDS = 40;
const ready = (s: State, n: ServiceName) => s.pods.filter((p) => p.service === n && p.phase === "ready").length;

function chaos(s: State, dice: { rng: number }): Action | null {
  const roll = (n: number) => Math.floor(random(dice) * n), rack = RACKS[roll(4)], node = s.nodes[roll(s.nodes.length)];
  switch (roll(30)) {
    case 0: return { type: "node", id: node.id, up: false };
    case 1: case 2: return { type: "node", id: node.id, up: true };
    case 3: return s.downRacks.length ? null : { type: "rack", rack, up: false };
    case 4: case 5: return { type: "rack", rack, up: true };
    case 6: return { type: "drain", id: node.id, on: true };
    case 7: case 8: return { type: "drain", id: node.id, on: false };
    case 9: return { type: "traffic", level: 0.5 + roll(6) / 2 };
    case 10: return { type: "release", service: NAMES[roll(NAMES.length)], bad: roll(2) === 0 };
    default: return null;
  }
}
/** Rules that hold every second, whatever has failed. */
function audit(s: State, before: State, label: string) {
  for (const n of s.nodes) { const u = usage(s, n.id), cap = MACHINES[n.machine]; assert.ok(u.cpu <= cap.cpu && u.mem <= cap.mem, `${label}: ${n.id} is over-committed`); }
  for (const p of s.pods) if (p.node) assert.ok(s.nodes.some((n) => n.id === p.node), `${label}: pod on a node that is gone`);
  for (const team of Object.keys(QUOTA) as (keyof typeof QUOTA)[]) assert.ok(s.pods.reduce((c, p) => c + (SERVICES[p.service].team === team ? SERVICES[p.service].cpu : 0), 0) <= QUOTA[team], `${label}: quota`);
  const were = new Set(before.pods.filter((p) => p.node).map((p) => p.id)), placed = s.pods.filter((p) => p.node && !were.has(p.id));
  assert.ok(placed.length <= RULES.bindsPerTick, `${label}: ${placed.length} placed in one second`);
  for (const n of s.nodes) assert.ok(s.pods.filter((p) => p.node === n.id && p.boundAt === s.now && placed.includes(p)).length <= RULES.startsPerNode, `${label}: stampede on ${n.id}`);
  for (const p of placed) { const n = s.nodes.find((o) => o.id === p.node)!; assert.ok(n.ready && !n.cordoned && (!n.reserved || SERVICES[p.service].allowReserved), `${label}: placed on an unusable node`); }
  for (const r of s.removals.filter((o) => o.at === s.now)) {
    if (r.why === "preempted") assert.ok(SERVICES[r.service].priority < SERVICES[r.by!].priority, `${label}: ${r.by} pushed out ${r.service}`);
  }
  // Counted from outside: if nothing broke this second, planned changes left enough copies serving.
  for (const name of NAMES) {
    const broke = before.pods.some((p) => p.service === name && p.phase === "ready" && !s.nodes.find((n) => n.id === p.node)?.alive && s.nodes.some((n) => n.id === p.node)) || s.removals.some((r) => r.at === s.now && r.why === "node lost" && r.service === name);
    if (!broke) assert.ok(ready(s, name) >= Math.min(ready(before, name), floorOf(s, name)), `${label}: ${name} fell to ${ready(s, name)}, floor ${floorOf(s, name)}`);
  }
}

for (const strategy of STRATEGIES) test(`${strategy}: limits, budgets and priorities hold through random failures, then the cluster converges`, () => {
  const seen = { preempted: 0, drain: 0, rollback: 0, lost: 0 };
  for (let seed = 1; seed <= SEEDS; seed++) {
    const s = create(seed, strategy), dice = { rng: seed * 104729 };
    const run = (n: number, faults: boolean) => { for (let i = 0; i < n; i++) {
      const a = faults ? chaos(s, dice) : null; if (a) act(s, a);
      const before = structuredClone(s); advance(s); audit(s, before, `${strategy} seed ${seed} at ${s.now} s`);
      for (const r of s.removals) if (r.at === s.now) { if (r.why === "preempted") seen.preempted++; if (r.why === "drain") seen.drain++; if (r.why === "rollback") seen.rollback++; if (r.why === "node lost") seen.lost++; }
    } };
    run(150, true);
    for (const rack of RACKS) act(s, { type: "rack", rack, up: true });
    for (const n of s.nodes) { act(s, { type: "node", id: n.id, up: true }); act(s, { type: "drain", id: n.id, on: false }); }
    act(s, { type: "traffic", level: 1 });
    run(170, false);
    assert.ok(settled(s), `${strategy} seed ${seed} did not settle: ${s.pods.filter((p) => p.phase !== "ready").map((p) => `${p.service} ${p.note} ${JSON.stringify(p.checks.map((c) => c.fail))}`).join("; ")} ${JSON.stringify(NAMES.map((n) => [n, s.services[n].desired, ready(s, n), s.services[n].rollout, s.services[n].blocked]))}`);
    const churn = s.nextPod; run(40, false);
    assert.ok(settled(s) || s.nodes.some((n) => n.removing), `${strategy} seed ${seed} left its settled state`);
    assert.ok(s.nextPod - churn < 25, `${strategy} seed ${seed} keeps moving work: ${s.nextPod - churn}`);
  }
  assert.ok(seen.preempted > 5 && seen.drain > 50 && seen.rollback > 10 && seen.lost > 100, `faults really happened: ${JSON.stringify(seen)}`);
});

test("with safety rules a dead rack leaves every service running, and packing can lose most of checkout", () => {
  let worst = 1;
  for (let seed = 1; seed <= 12; seed++) for (const rack of RACKS) for (const strategy of STRATEGIES) {
    const s = rerun(seed, strategy, [], 90), left = (n: ServiceName) => s.pods.filter((p) => p.service === n && p.phase === "ready" && !p.node!.startsWith(rack)).length / ready(s, n);
    if (strategy === "pack") worst = Math.min(worst, left("checkout"));
    else { assert.ok(left("checkout") >= 0.6, `${strategy} seed ${seed} rack ${rack}`); for (const n of ["web", "search", "fraud"] as ServiceName[]) assert.ok(left(n) >= 0.5, `${strategy} seed ${seed} rack ${rack} ${n}`); }
  }
  assert.ok(worst <= 0.2, `packing kept ${worst} of checkout`);
});

test("workloads move only after the grace period, and a short blip moves nothing", () => {
  const s = rerun(2, "balanced", [], 60), id = s.pods.find((p) => p.service === "checkout")!.node!, had = s.pods.filter((p) => p.node === id).map((p) => p.id);
  act(s, { type: "node", id, up: false });
  for (let i = 0; i < RULES.grace - 2; i++) advance(s);
  assert.deepEqual(s.pods.filter((p) => p.node === id).map((p) => p.id), had);
  act(s, { type: "node", id, up: true }); advance(s);
  assert.ok(had.every((p) => s.pods.some((o) => o.id === p && o.node === id)));
  act(s, { type: "node", id, up: false });
  for (let i = 0; i < RULES.grace + 1; i++) advance(s);
  assert.equal(s.pods.filter((p) => p.node === id).length, 0);
});

test("a bad release stops at one copy and rolls back. A good one reaches every copy", () => {
  const s = rerun(3, "balanced", [], 60);
  act(s, { type: "release", service: "checkout", bad: true });
  let most = 0; for (let i = 0; i < 40; i++) { advance(s); most = Math.max(most, s.pods.filter((p) => p.version === 2).length); }
  assert.equal(most, 1); assert.equal(s.services.checkout.stable, 1); assert.equal(s.services.checkout.rollout, null);
  act(s, { type: "release", service: "checkout", bad: false });
  for (let i = 0; i < 90; i++) advance(s);
  assert.equal(s.services.checkout.stable, 3); assert.ok(settled(s));
});

test("copies grow at once with traffic and shrink only after a calm spell", () => {
  const s = rerun(4, "balanced", [], 60), start = s.services.web.desired;
  act(s, { type: "traffic", level: 2 }); advance(s); assert.ok(s.services.web.desired > start);
  for (let i = 0; i < 10; i++) advance(s);
  const top = s.services.web.desired;
  act(s, { type: "traffic", level: 0.5 }); for (let i = 0; i < RULES.calmBeforeShrinking - 2; i++) advance(s);
  assert.equal(s.services.web.desired, top);
  for (let i = 0; i < 10; i++) advance(s); assert.ok(s.services.web.desired < top);
});

test("nothing is evicted when most of the cluster goes silent at once", () => {
  const s = rerun(5, "balanced", [], 60), pods = s.pods.length;
  for (const rack of ["A1", "A2", "B1"]) act(s, { type: "rack", rack, up: false });
  for (let i = 0; i < 30; i++) advance(s);
  assert.equal(s.removals.filter((r) => r.why === "node lost").length, 0); assert.ok(s.pods.length >= pods);
});

test("equal priority is never a victim, and filters name their reason", () => {
  const s = rerun(6, "balanced", [], 60);
  for (const n of s.nodes) for (const name of NAMES) for (const v of victims(s, name, n) ?? []) assert.ok(SERVICES[v.service].priority < SERVICES[name].priority);
  assert.equal(refuse(s, "web", s.nodes.find((n) => n.reserved)!), "reserved for fraud checks");
});

test("step leaves its input alone and is repeatable", () => {
  const s = rerun(7, "spread", [], 30), copy = structuredClone(s);
  assert.deepEqual(step(s), step(s)); assert.deepEqual(s, copy);
});
