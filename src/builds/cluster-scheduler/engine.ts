import { MACHINES, NODES_KEPT_PER_RACK, QUOTA, RACKS, SERVICES, SLOTS, type Machine, type ServiceName, type Spec, type Team } from "./catalog.ts";

/** pack: fill machines, no safety rules. balanced: safety rules first, then fill. spread: safety rules, emptiest machine first. */
export type Strategy = "pack" | "balanced" | "spread";
export type Node = {
  id: string; rack: string; zone: string; machine: Machine; reserved: boolean;
  /** What is physically true. The controllers below may not look at this. */ alive: boolean;
  /** What the control plane knows. */ heartbeat: number; ready: boolean; bootAt: number; cordoned: boolean; removing: boolean; lowSince: number | null;
};
export type Check = { node: string; fail: string | null; score: number };
export type Pod = {
  id: number; service: ServiceName; version: number; node: string | null; phase: "pending" | "starting" | "ready";
  born: number; boundAt: number; /** When it last could not be placed anywhere, and why. */ stuckSince: number | null; checks: Check[]; note: string;
};
export type Service = {
  desired: number; stable: number; rollout: { version: number; phase: "canary" | "rolling"; goodSince: number | null } | null;
  load: number; served: number; asked: number; answered: number; worst: number; advice: { at: number; n: number }[]; blocked: string | null;
};
export type Removal = { at: number; pod: number; service: ServiceName; why: "node lost" | "drain" | "preempted" | "scale down" | "rollout" | "rollback"; by: ServiceName | null; readyLeft: number; floor: number; wasReady: boolean };
export type State = {
  now: number; rng: number; strategy: Strategy; traffic: number; nodes: Node[]; pods: Pod[]; services: Record<ServiceName, Service>;
  downRacks: string[]; nextPod: number; nextVersion: number; bad: number[]; cost: number; binds: number; removals: Removal[]; log: string[]; history: { at: number; served: number; nodes: number }[];
};
export const NAMES = Object.keys(SERVICES) as ServiceName[];
export const RULES = {
  /** Missed heartbeats before a node counts as failed and its workloads are replaced. */ grace: 8,
  /** Traffic stops going to a silent node sooner than workloads are moved. */ probe: 2,
  bindsPerTick: 3, startsPerNode: 4, startTime: 3, bootTime: 6, readyDeadline: 10, bake: 6,
  target: 0.7, calmBeforeShrinking: 20, idleNode: 0.5, idleFor: 15, minNodes: 4,
} as const;

const specOf = (p: Pod): Spec => SERVICES[p.service];
const label = (p: Pod) => `${p.service}-${p.id}`;
const say = (s: State, text: string) => { s.log.unshift(`${s.now} s: ${text}`); s.log.length = Math.min(s.log.length, 12); };
const podsOf = (s: State, name: ServiceName) => s.pods.filter((p) => p.service === name);
const readyOf = (s: State, name: ServiceName) => s.pods.filter((p) => p.service === name && p.phase === "ready").length;
export const usage = (s: State, node: string) => s.pods.reduce((u, p) => (p.node === node ? { cpu: u.cpu + specOf(p).cpu, mem: u.mem + specOf(p).mem } : u), { cpu: 0, mem: 0 });
/** The fewest ready copies a planned change may leave. */
export const floorOf = (s: State, name: ServiceName) => Math.ceil(s.services[name].desired * SERVICES[name].keep);
const usable = (n: Node) => n.ready && !n.cordoned;

function newNode(id: string, machine: Machine, now: number, booted: boolean, reserved = false): Node {
  const rack = id.slice(0, 2);
  return { id, rack, zone: rack[0], machine, reserved, alive: true, heartbeat: now, ready: booted, bootAt: booted ? now : now + RULES.bootTime, cordoned: false, removing: false, lowSince: null };
}
export function create(seed: number, strategy: Strategy = "balanced"): State {
  const nodes = RACKS.flatMap((r, i) => [newNode(`${r}-1`, i ? "large" : "small", 0, true, r === "A1"), newNode(`${r}-2`, "small", 0, true)]);
  const services = Object.fromEntries(NAMES.map((n): [ServiceName, Service] => [n, { desired: SERVICES[n].start, stable: 1, rollout: null, load: SERVICES[n].load, served: SERVICES[n].load, asked: 0, answered: 0, worst: 1, advice: [], blocked: null }])) as Record<ServiceName, Service>;
  return { now: 0, rng: seed, strategy, traffic: 1, nodes, pods: [], services, downRacks: [], nextPod: 1, nextVersion: 2, bad: [], cost: 0, binds: 0, removals: [], log: ["0 s: The cluster starts empty and fills to its desired state."], history: [] };
}
/** Mulberry32. Seeded, so strategies can be compared on the same traffic. */
export function random(s: { rng: number }) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let x = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

/** Filter. Returns the first reason this workload may not run on this node, or null. */
export function refuse(s: State, name: ServiceName, n: Node, ignoreRoom = false): string | null {
  const spec = SERVICES[name];
  if (!n.ready) return s.now < n.bootAt ? "still booting" : "not responding";
  if (n.cordoned) return "being drained";
  if (n.reserved && !spec.allowReserved) return "reserved for fraud checks";
  if (!ignoreRoom) {
    const used = usage(s, n.id), cap = MACHINES[n.machine];
    if (used.cpu + spec.cpu > cap.cpu) return `needs ${spec.cpu} CPU, ${cap.cpu - used.cpu} free`;
    if (used.mem + spec.mem > cap.mem) return `needs ${spec.mem} GB, ${cap.mem - used.mem} GB free`;
  }
  if (s.strategy === "pack") return null;
  const mine = s.pods.filter((p) => p.service === name && p.node);
  if (spec.oneper === "node" && mine.some((p) => p.node === n.id)) return "already runs a copy, one per node";
  if (spec.skew !== null) {
    // Racks with nowhere to run are left out, or one dead rack would block every new copy.
    const open = [...new Set(s.nodes.filter((o) => usable(o) && (!o.reserved || spec.allowReserved)).map((o) => o.rack))];
    const at = (rack: string) => mine.filter((p) => p.node!.startsWith(rack)).length;
    if (at(n.rack) + 1 - Math.min(...open.map(at)) > spec.skew) return `rack ${n.rack} would hold too many copies`;
  }
  return null;
}
/** Score. Higher is better. */
export function rate(s: State, name: ServiceName, n: Node): number {
  const spec = SERVICES[name], used = usage(s, n.id), cap = MACHINES[n.machine];
  const full = ((used.cpu + spec.cpu) / cap.cpu + (used.mem + spec.mem) / cap.mem) / 2;
  if (s.strategy === "pack") return Math.round(100 * full);
  const mine = s.pods.filter((p) => p.service === name && p.node), share = (hit: (id: string) => boolean) => mine.length ? mine.filter((p) => hit(p.node!)).length / mine.length : 0;
  const apart = 1 - (share((id) => id === n.id) + share((id) => id.startsWith(n.rack)) + share((id) => id[0] === n.zone)) / 3;
  return Math.round(50 * apart + 50 * (s.strategy === "spread" ? 1 - full : full));
}

function remove(s: State, p: Pod, why: Removal["why"], by: ServiceName | null = null) {
  s.pods = s.pods.filter((o) => o !== p);
  s.removals.push({ at: s.now, pod: p.id, service: p.service, why, by, readyLeft: readyOf(s, p.service), floor: floorOf(s, p.service), wasReady: p.phase === "ready" });
  if (s.removals.length > 400) s.removals.shift();
}
/** Every planned removal asks this first. Losing a copy that isn't serving costs nothing. */
const maySpare = (s: State, p: Pod) => p.phase !== "ready" || readyOf(s, p.service) - 1 >= floorOf(s, p.service);

function bind(s: State, p: Pod, n: Node, note: string) {
  p.node = n.id; p.phase = "starting"; p.boundAt = s.now; p.stuckSince = null; p.note = note; s.binds++;
}
/** The cheapest set of strictly less important workloads whose removal makes room, or null. */
export function victims(s: State, name: ServiceName, n: Node): Pod[] | null {
  if (refuse(s, name, n, true)) return null;
  const spec = SERVICES[name], used = usage(s, n.id), cap = MACHINES[n.machine], spare = new Map<ServiceName, number>(), out: Pod[] = [];
  const fits = () => used.cpu + spec.cpu <= cap.cpu && used.mem + spec.mem <= cap.mem;
  for (const p of s.pods.filter((o) => o.node === n.id && specOf(o).priority < spec.priority).sort((a, b) => specOf(a).priority - specOf(b).priority || b.boundAt - a.boundAt)) {
    if (fits()) break;
    const left = spare.get(p.service) ?? readyOf(s, p.service) - floorOf(s, p.service);
    if (p.phase === "ready") { if (left < 1) continue; spare.set(p.service, left - 1); }
    out.push(p); used.cpu -= specOf(p).cpu; used.mem -= specOf(p).mem;
  }
  return fits() ? out : null;
}

function schedule(s: State) {
  const queue = s.pods.filter((p) => !p.node).sort((a, b) => specOf(b).priority - specOf(a).priority || a.born - b.born || a.id - b.id);
  let left: number = RULES.bindsPerTick;
  for (const p of queue) {
    // After a rack fails, everything wants to move at once. A small budget keeps the survivors from being swamped.
    if (left === 0) { if (!p.checks.length) p.note = "Waiting its turn. Only a few workloads start each second."; continue; }
    p.checks = s.nodes.map((n) => { const fail = refuse(s, p.service, n); return { node: n.id, fail, score: fail ? 0 : rate(s, p.service, n) }; });
    const fits = p.checks.filter((c) => !c.fail).sort((a, b) => b.score - a.score || a.node.localeCompare(b.node));
    const calm = fits.find((c) => s.pods.filter((o) => o.node === c.node && o.phase === "starting").length < RULES.startsPerNode);
    if (calm) { bind(s, p, nodeOf(s, calm.node)!, calm === fits[0] ? `Scored ${calm.score}, the best of ${fits.length} that had room.` : `Scored ${calm.score}. Better matches were busy starting other workloads.`); left--; continue; }
    if (fits.length) { p.note = "The machines with room are already starting other workloads."; continue; }
    const options = s.nodes.flatMap((n) => { const v = victims(s, p.service, n); return v?.length ? [{ n, v }] : []; }).sort((a, b) => a.v.length - b.v.length || a.n.id.localeCompare(b.n.id));
    if (options.length) {
      const { n, v } = options[0];
      for (const o of v) { say(s, `${label(p)} is more important, so ${label(o)} gave up its place on ${n.id}.`); remove(s, o, "preempted", p.service); }
      bind(s, p, n, `No machine had room. It replaced ${v.map(label).join(", ")}, which ${v.length > 1 ? "are" : "is"} less important.`); left--; continue;
    }
    p.stuckSince ??= s.now;
    p.note = "No machine can take it.";
  }
}
export const nodeOf = (s: State, id: string) => s.nodes.find((n) => n.id === id);

/** Heartbeats are the only way the control plane learns that a machine is gone. */
function watchNodes(s: State) {
  for (const n of s.nodes) {
    if (n.alive && s.now >= n.bootAt) {
      n.heartbeat = s.now;
      if (!n.ready) { n.ready = true; say(s, `Machine ${n.id} is ready.`); }
    }
    const silent = s.now - n.heartbeat;
    if (silent >= RULES.probe) for (const p of s.pods) if (p.node === n.id && p.phase === "ready") { p.phase = "starting"; p.boundAt = s.now; }
  }
  const lost = s.nodes.filter((n) => s.now >= n.bootAt && s.now - n.heartbeat >= RULES.grace);
  for (const n of lost) if (n.ready) { n.ready = false; say(s, `Machine ${n.id} missed ${RULES.grace} s of heartbeats and is marked failed.`); }
  // If most of the cluster looks dead, the likelier fault is the control plane's own network. Moving everything would make it worse.
  if (lost.length * 2 > s.nodes.length) return;
  for (const n of lost) for (const p of s.pods.filter((o) => o.node === n.id)) remove(s, p, "node lost");
}

function progress(s: State) {
  for (const p of s.pods) {
    const n = p.node ? nodeOf(s, p.node) : null;
    if (p.phase === "starting" && n?.alive && s.now - n.heartbeat < 1 && s.now - p.boundAt >= RULES.startTime && !s.bad.includes(p.version)) p.phase = "ready";
  }
}

/** Shares each second's requests over the ready copies and works out what each machine can really give. */
function serve(s: State) {
  const jobs = s.pods.flatMap((p) => { const spec = specOf(p); return p.phase === "ready" && spec.perCore ? [{ p, spec, share: s.services[p.service].load / readyOf(s, p.service), cpu: 0 }] : []; });
  for (const n of s.nodes) {
    const here = jobs.filter((j) => j.p.node === n.id && n.alive), wants = (j: (typeof jobs)[number]) => Math.min(j.spec.limit, j.share / j.spec.perCore);
    const batch = s.pods.filter((p) => p.node === n.id && !specOf(p).perCore).reduce((c, p) => c + specOf(p).cpu, 0);
    // The request is guaranteed. Anything above it, up to the limit, comes from whatever the machine has spare.
    for (const j of here) j.cpu = Math.min(wants(j), j.spec.cpu);
    const spare = MACHINES[n.machine].cpu - batch - here.reduce((c, j) => c + j.cpu, 0), extra = here.reduce((c, j) => c + wants(j) - j.cpu, 0);
    for (const j of here) j.cpu += extra > 0 ? (wants(j) - j.cpu) * Math.min(1, Math.max(0, spare) / extra) : 0;
  }
  for (const name of NAMES) if (SERVICES[name].perCore) {
    const v = s.services[name];
    v.served = Math.min(v.load, jobs.filter((j) => j.p.service === name).reduce((r, j) => r + j.cpu * j.spec.perCore, 0));
    if (s.now > 15) { v.asked += v.load; v.answered += v.served; v.worst = Math.min(v.worst, v.served / v.load); }
  }
}

/** Decides how many copies each service needs. Grows at once, shrinks only after a calm spell. */
function scaleServices(s: State) {
  for (const name of NAMES) {
    const spec = SERVICES[name], v = s.services[name];
    if (!spec.perCore) continue;
    v.load = spec.load * s.traffic * (0.96 + 0.08 * random(s));
    const need = Math.ceil(v.load / (spec.perCore * spec.cpu * RULES.target) - 0.1), want = Math.min(spec.max, Math.max(spec.min, need));
    v.advice = [...v.advice.filter((a) => s.now - a.at < RULES.calmBeforeShrinking), { at: s.now, n: want }];
    const next = want > v.desired ? Math.min(want, v.desired * 2) : Math.min(v.desired, Math.max(...v.advice.map((a) => a.n)));
    if (next !== v.desired) { say(s, `${name} goes from ${v.desired} to ${next} copies.`); v.desired = next; }
  }
}

function createPod(s: State, name: ServiceName, version: number): boolean {
  const spec = SERVICES[name], used = s.pods.filter((p) => specOf(p).team === spec.team).reduce((c, p) => c + specOf(p).cpu, 0);
  if (used + spec.cpu > QUOTA[spec.team]) { s.services[name].blocked = `Team ${spec.team} has used ${used} of its ${QUOTA[spec.team]} CPU quota.`; return false; }
  s.pods.push({ id: s.nextPod++, service: name, version, node: null, phase: "pending", born: s.now, boundAt: 0, stuckSince: null, checks: [], note: "Just created." });
  return true;
}
/** Which copy to give up first: one that isn't serving, then one from the most crowded rack. */
function leastUseful(s: State, pods: Pod[]) {
  const crowd = (p: Pod) => (p.node ? pods.filter((o) => o.node?.startsWith(p.node!.slice(0, 2))).length : 99);
  return [...pods].sort((a, b) => Number(a.phase === "ready") - Number(b.phase === "ready") || crowd(b) - crowd(a) || b.id - a.id)[0] as Pod | undefined;
}

/** The reconciliation loop. It compares what exists with what is wanted and makes one small step. It keeps no memory of earlier steps. */
function reconcile(s: State, name: ServiceName) {
  const v = s.services[name], r = v.rollout, all = podsOf(s, name);
  v.blocked = null;
  if (!r) {
    for (let n = all.length; n < v.desired; n++) if (!createPod(s, name, v.stable)) break;
    const extra = all.length > v.desired ? leastUseful(s, all) : undefined;
    if (extra && maySpare(s, extra)) remove(s, extra, "scale down");
    return;
  }
  const fresh = all.filter((p) => p.version === r.version), old = all.filter((p) => p.version !== r.version), good = fresh.filter((p) => p.phase === "ready").length;
  if (fresh.some((p) => p.phase === "starting" && nodeOf(s, p.node!)?.ready && s.now - p.boundAt > RULES.readyDeadline)) {
    for (const p of fresh) remove(s, p, "rollback");
    v.rollout = null;
    say(s, `${name} version ${r.version} never became ready. Rolled back to version ${v.stable}.`);
    return;
  }
  if (r.phase === "canary") {
    r.goodSince = good ? r.goodSince ?? s.now : null;
    if (r.goodSince !== null && s.now - r.goodSince >= RULES.bake) { r.phase = "rolling"; say(s, `${name} version ${r.version} stayed healthy on one copy. Rolling out to the rest.`); }
  }
  if (!old.length && good >= v.desired) { v.stable = r.version; v.rollout = null; say(s, `${name} is fully on version ${v.stable}.`); return; }
  const canary = r.phase === "canary";
  // Until the first copy has proved itself, lost copies are replaced with the version known to work.
  if (canary) for (let n = old.length; n < v.desired - (fresh.length ? 1 : 0); n++) if (!createPod(s, name, v.stable)) break;
  const wantsFresh = canary ? !fresh.length : fresh.length < v.desired && fresh.length <= good;
  const stuck = wantsFresh && (all.length > v.desired || !createPod(s, name, r.version));
  const surplus = old.length + good > v.desired || stuck ? leastUseful(s, old) : undefined;
  if (surplus && maySpare(s, surplus)) remove(s, surplus, "rollout");
}

/** Empties cordoned nodes as fast as the disruption budgets allow, and no faster. */
function drain(s: State) {
  for (const n of s.nodes.filter((o) => o.cordoned && o.ready)) {
    const next = s.pods.find((p) => p.node === n.id && maySpare(s, p));
    if (next) remove(s, next, "drain");
    if (n.removing && !s.pods.some((p) => p.node === n.id)) { s.nodes = s.nodes.filter((o) => o !== n); say(s, `Machine ${n.id} was mostly idle, so it was emptied and returned.`); }
  }
}

/** Buys a node when something can't be placed, and returns one when the rest can absorb its work. */
function scaleNodes(s: State) {
  const stuck = s.pods.filter((p) => p.stuckSince !== null && s.now - p.stuckSince >= 2), booting = s.nodes.filter((n) => s.now < n.bootAt).length;
  if (stuck.length && booting < Math.min(3, Math.ceil(stuck.length / 3))) {
    const first = stuck.sort((a, b) => specOf(b).priority - specOf(a).priority)[0], cpu = stuck.reduce((c, p) => c + specOf(p).cpu, 0);
    const machine: Machine = cpu > MACHINES.small.cpu ? "large" : "small";
    const free = RACKS.filter((r) => !s.downRacks.includes(r)).flatMap((r) => SLOTS.map((i) => `${r}-${i}`)).filter((id) => !nodeOf(s, id));
    const load = (id: string) => s.nodes.filter((n) => n.rack === id.slice(0, 2)).length;
    // Try the purchase on paper first. A node the workload would refuse is money wasted.
    const id = free.sort((a, b) => load(a) - load(b) || a.localeCompare(b)).find((slot) => { const trial = { ...newNode(slot, machine, s.now, true) }; return !refuse({ ...s, nodes: [...s.nodes, trial] }, first.service, trial); });
    if (id) { s.nodes = [...s.nodes, newNode(id, machine, s.now, false)].sort((a, b) => a.id.localeCompare(b.id)); say(s, `${label(first)} has nowhere to run. Adding ${machine} machine ${id}.`); }
    return;
  }
  for (const n of s.nodes) {
    const u = usage(s, n.id), cap = MACHINES[n.machine], low = usable(n) && !n.reserved && Math.max(u.cpu / cap.cpu, u.mem / cap.mem) < RULES.idleNode;
    n.lowSince = low ? n.lowSince ?? s.now : null;
  }
  if (booting || s.pods.some((p) => p.phase !== "ready") || s.nodes.some((n) => n.cordoned || !n.ready) || NAMES.some((x) => s.services[x].rollout) || s.nodes.length <= RULES.minNodes) return;
  const idle = s.nodes.filter((n) => n.lowSince !== null && s.now - n.lowSince >= RULES.idleFor && (s.strategy === "pack" || s.nodes.filter((o) => o.rack === n.rack && !o.reserved).length > NODES_KEPT_PER_RACK)).find((n) => absorbs(s, n));
  if (idle) { idle.cordoned = true; idle.removing = true; }
}
/** Whether the other nodes could take everything on this one. Tried on a copy, workload by workload. */
function absorbs(s: State, n: Node) {
  const trial: State = { ...s, nodes: s.nodes.filter((o) => o !== n), pods: s.pods.filter((p) => p.node !== n.id) };
  return s.pods.filter((p) => p.node === n.id).every((p) => {
    const to = trial.nodes.filter((o) => !refuse(trial, p.service, o)).sort((a, b) => rate(trial, p.service, b) - rate(trial, p.service, a))[0];
    if (to) trial.pods.push({ ...p, node: to.id });
    return !!to;
  });
}

export type Action =
  | { type: "node"; id: string; up: boolean } | { type: "rack"; rack: string; up: boolean } | { type: "drain"; id: string; on: boolean }
  | { type: "traffic"; level: number } | { type: "release"; service: ServiceName; bad: boolean };
export function act(s: State, a: Action) {
  if (a.type === "traffic") { s.traffic = a.level; return; }
  if (a.type === "release") {
    if (s.services[a.service].rollout) return;
    const version = s.nextVersion++;
    if (a.bad) s.bad.push(version);
    s.services[a.service].rollout = { version, phase: "canary", goodSince: null };
    say(s, `${a.service} version ${version} is released to one copy first.`); return;
  }
  if (a.type === "drain") { const n = nodeOf(s, a.id); if (n) { n.cordoned = a.on; n.removing = false; say(s, a.on ? `Machine ${n.id} is being drained for maintenance.` : `Machine ${n.id} takes work again.`); } return; }
  if (a.type === "rack") s.downRacks = a.up ? s.downRacks.filter((r) => r !== a.rack) : [...new Set([...s.downRacks, a.rack])];
  const hit = s.nodes.filter((n) => (a.type === "rack" ? n.rack === a.rack : n.id === a.id) && n.alive !== a.up && (!a.up || !s.downRacks.includes(n.rack)));
  for (const n of hit) {
    n.alive = a.up;
    // Power loss restarts whatever was still assigned here.
    if (a.up) for (const p of s.pods) if (p.node === n.id) { p.phase = "starting"; p.boundAt = s.now; }
  }
  if (a.type === "rack") say(s, a.up ? `Rack ${a.rack} has power again.` : `Rack ${a.rack} lost power. ${hit.length} machines went silent.`);
  else if (hit.length) say(s, `Machine ${a.id} ${a.up ? "is repaired" : "stopped"}.`);
}

/** One second. Each controller acts alone on shared state, so any of them can be behind and the rest still work. Changes `s`. */
export function advance(s: State) {
  s.now++;
  watchNodes(s); progress(s); scaleServices(s);
  for (const name of NAMES) reconcile(s, name);
  drain(s); schedule(s); scaleNodes(s); serve(s);
  s.cost += s.nodes.filter((n) => n.alive).reduce((c, n) => c + MACHINES[n.machine].price, 0) / 3600;
  const live = NAMES.filter((n) => SERVICES[n].perCore);
  s.history.push({ at: s.now, served: live.reduce((r, n) => r + s.services[n].served / s.services[n].load, 0) / live.length, nodes: s.nodes.filter((n) => n.alive).length });
  if (s.history.length > 120) s.history.shift();
}
export const step = (prev: State) => { const s = structuredClone(prev); advance(s); return s; };
/** Same seed, same events, another strategy. */
export function rerun(seed: number, strategy: Strategy, history: { at: number; action: Action }[], until: number) {
  const s = create(seed, strategy);
  while (s.now < until) { for (const h of history) if (h.at === s.now) act(s, h.action); advance(s); }
  for (const h of history) if (h.at === s.now) act(s, h.action);
  return s;
}
/** Everything in place: right number, right version, nothing waiting. */
export const settled = (s: State) => NAMES.every((n) => { const v = s.services[n], pods = podsOf(s, n); return !v.rollout && pods.length === v.desired && pods.every((p) => p.phase === "ready" && p.version === v.stable); });
export type { ServiceName, Team };
