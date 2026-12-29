// A discrete-event simulation of clients, a gateway, a service tier and two dependencies.
// Nothing here is scripted: queues grow because workers are busy, and the outage lasts because clients retry.
// The simulation object is changed in place for speed. The same seed, settings and calls always give the same run.
import { admit, ALERTS, allow, breaker, budget, bucket, deposit, draw, exponential, firing, percentile, pop, push, record, shared, SLO, spend, take, type Breaker, type Bucket, type Budget, type Shared, type Timed } from "./primitives.ts";

export type Kind = "checkout" | "browse";
export const KINDS: Kind[] = ["checkout", "browse"];
export type Protections = {
  retry: "none" | "fixed" | "jitter"; budget: boolean; limit: "off" | "node" | "shared";
  bounded: boolean; deadline: boolean; shed: boolean; bulkhead: boolean; breaker: boolean; hedge: boolean; fallback: boolean;
};
export const NONE: Protections = { retry: "fixed", budget: false, limit: "off", bounded: false, deadline: false, shed: false, bulkhead: false, breaker: false, hedge: false, fallback: false };
export const ALL: Protections = { retry: "jitter", budget: true, limit: "shared", bounded: true, deadline: true, shed: true, bulkhead: true, breaker: true, hedge: true, fallback: true };

export type Config = {
  rate: number; checkoutShare: number; replicas: number; workers: number; localMs: number; depMs: number; depSlots: number;
  /** Share of dependency calls that take eight times as long, as real ones sometimes do. */ hiccup: number;
  clientTimeout: number; attempts: number; limitRate: number; queueLimit: number; slowFactor: number;
};
export const CONFIG: Config = { rate: 140, checkoutShare: 0.4, replicas: 3, workers: 8, localMs: 40, depMs: 60, depSlots: 40, hiccup: 0.02, clientTimeout: 500, attempts: 4, limitRate: 200, queueLimit: 16, slowFactor: 20 };
const FIXED_MS = 100, BACKOFF_MS = 100, BACKOFF_MAX = 2000, CALL_TIMEOUT = 300, HEDGE_MS = 150, STALE_MS = 60_000;
const SHED = { afterMs: 100, target: { browse: 20, checkout: 200 } };
export const SAMPLE_MS = 500, GATEWAYS = 3, HOP_MS = 420;

type User = { id: number; kind: Kind; key: number; start: number; attempts: number; node: number };
export type Attempt = { user: User; start: number; enq: number; order: number; /** The client has its answer or has stopped waiting. */ closed: boolean };
type Call = { a: Attempt; r: number; slot: number; done: boolean; epoch: number | null };
type Replica = { slots: (Attempt | null)[]; queue: Record<Kind, Attempt[]>; above: Record<Kind, number | null>; breakers: Record<Kind, Breaker> };
type Dependency = { busy: number; queue: { c: Call; copy: number }[]; served: number };
type Event = { type: "arrive" } | { type: "retry"; u: User } | { type: "give-up"; a: Attempt } | { type: "local-done"; a: Attempt; r: number; slot: number }
  | { type: "dep-done"; c: Call } | { type: "call-timeout"; c: Call } | { type: "hedge"; c: Call } | { type: "sample" };
export type Leg = "to-gateway" | "to-service" | "to-dependency" | "answered" | "refused";
export type Hop = { id: number; kind: Kind; leg: Leg; r: number; t: number };
export type Sample = { t: number; good: number; bad: number; stale: number; checkoutGood: number; checkoutBad: number; attempts: number; useful: number; wasted: number; p99: number; queued: number; spent: number };
export type Count = "users" | "attempts" | "retries" | "good" | "bad" | "stale" | "retryDenied" | "limited" | "full" | "expired" | "shed" | "shortCircuit" | "hedges" | "calls" | "useful" | "wasted";
export type Sim = {
  cfg: Config; on: Protections; seed: number; now: number; n: number; events: Timed<Event>[]; slow: { from: number; to: number } | null;
  replicas: Replica[]; deps: Record<Kind, Dependency>; retryBudget: Budget; nodes: Bucket[]; limiter: Shared; cache: Map<number, number>;
  counts: Record<Count, number>; open: Sample & { lat: number[] }; lastLat: number[]; samples: Sample[]; alerts: Record<string, boolean>;
  hops: Hop[]; log: { t: number; text: string; tone: "good" | "bad" | "warn" }[];
  /** For checking against queueing theory: requests in the service tier integrated over time, and their time inside. */
  inside: number; area: number; areaAt: number; left: number; timeInside: number;
};

const emptySample = (t: number, spent = 0): Sample & { lat: number[] } => ({ t, good: 0, bad: 0, stale: 0, checkoutGood: 0, checkoutBad: 0, attempts: 0, useful: 0, wasted: 0, p99: 0, queued: 0, spent, lat: [] });
const COUNTS: Count[] = ["users", "attempts", "retries", "good", "bad", "stale", "retryDenied", "limited", "full", "expired", "shed", "shortCircuit", "hedges", "calls", "useful", "wasted"];
export function createSim(seed: number, on: Protections = NONE, cfg: Partial<Config> = {}): Sim {
  const c = { ...CONFIG, ...cfg };
  const dep = (): Dependency => ({ busy: 0, queue: [], served: 0 });
  const s: Sim = {
    cfg: c, on: { ...on }, seed, now: 0, n: 0, events: [], slow: null,
    replicas: Array.from({ length: c.replicas }, () => ({ slots: Array<Attempt | null>(c.workers).fill(null), queue: { checkout: [], browse: [] }, above: { checkout: null, browse: null }, breakers: { checkout: breaker(), browse: breaker() } })),
    deps: { checkout: dep(), browse: dep() }, retryBudget: budget(), nodes: Array.from({ length: GATEWAYS }, () => bucket(c.limitRate / GATEWAYS, 10)), limiter: shared(c.limitRate, 30, GATEWAYS), cache: new Map(),
    counts: Object.fromEntries(COUNTS.map((k) => [k, 0])) as Record<Count, number>, open: emptySample(0), lastLat: [], samples: [], alerts: {}, hops: [], log: [],
    inside: 0, area: 0, areaAt: 0, left: 0, timeInside: 0,
  };
  at(s, exponential(1000 / c.rate, draw(seed, 1, 0)), { type: "arrive" });
  at(s, SAMPLE_MS, { type: "sample" });
  return s;
}
const at = (s: Sim, delay: number, e: Event) => push(s.events, { t: s.now + delay, n: s.n++, e });
export const isSlow = (s: Sim) => !!s.slow && s.now >= s.slow.from && s.now < s.slow.to;
export function injectSlowdown(s: Sim, ms = 10_000) { s.slow = { from: s.now, to: s.now + ms }; say(s, "bad", `Recommendations became ${s.cfg.slowFactor} times slower`); }
/** Protections can be changed while the simulation runs, including in the middle of an outage. */
export function protect(s: Sim, change: Partial<Protections>) { Object.assign(s.on, change); for (let r = 0; r < s.replicas.length; r++) dispatch(s, r); }
export const waiting = (r: Replica) => r.queue.checkout.length + r.queue.browse.length;
export const bulkheadSize = (s: Sim) => Math.max(1, Math.floor(s.cfg.workers / 2));

export function run(s: Sim, until: number): Sim {
  while (s.events.length && s.events[0].t <= until) { const next = pop(s.events)!; s.now = next.t; handle(s, next.e); }
  s.now = until;
  return s;
}
function say(s: Sim, tone: "good" | "bad" | "warn", text: string) { s.log.push({ t: s.now, text, tone }); if (s.log.length > 40) s.log.shift(); }
/** Movements of the last few hundred milliseconds, kept for a third of users so the drawing stays legible. */
function hop(s: Sim, u: User, leg: Leg, r = 0) {
  while (s.hops.length && s.hops[0].t < s.now - HOP_MS) s.hops.shift();
  if (u.id % 3 === 0) s.hops.push({ id: u.id, kind: u.kind, leg, r, t: s.now });
}
function inside(s: Sim, change: number) { s.area += s.inside * (s.now - s.areaAt); s.areaAt = s.now; s.inside += change; }

function handle(s: Sim, e: Event) {
  if (e.type === "arrive") return arrive(s);
  if (e.type === "retry") return attempt(s, e.u);
  if (e.type === "give-up") { if (!e.a.closed) { e.a.closed = true; retry(s, e.a.user); } return; }
  if (e.type === "local-done") return callDependency(s, e.a, e.r, e.slot);
  if (e.type === "dep-done") return dependencyDone(s, e.c);
  if (e.type === "call-timeout") { if (!e.c.done) finishCall(s, e.c, false); return; }
  if (e.type === "hedge") return hedge(s, e.c);
  sample(s);
}

// ---- Clients -------------------------------------------------------------------------------------------------------
function arrive(s: Sim) {
  const id = ++s.counts.users, pick = draw(s.seed, 4, id);
  // Most traffic lands on the first gateway node, which is what makes an even split of a shared limit wrong.
  const u: User = { id, kind: draw(s.seed, 2, id) < s.cfg.checkoutShare ? "checkout" : "browse", key: Math.floor(draw(s.seed, 3, id) ** 2 * 60), start: s.now, attempts: 0, node: pick < 0.6 ? 0 : pick < 0.85 ? 1 : 2 };
  at(s, exponential(1000 / s.cfg.rate, draw(s.seed, 1, id)), { type: "arrive" });
  deposit(s.retryBudget);
  attempt(s, u);
}
function attempt(s: Sim, u: User) {
  u.attempts++; s.counts.attempts++; s.open.attempts++;
  const a: Attempt = { user: u, start: s.now, enq: s.now, order: s.counts.attempts, closed: false };
  if (Number.isFinite(s.cfg.clientTimeout)) at(s, s.cfg.clientTimeout, { type: "give-up", a });
  hop(s, u, "to-gateway");
  const ok = s.on.limit === "off" || (s.on.limit === "node" ? take(s.nodes[u.node], s.now) > 0 : admit(s.limiter, u.node, s.now));
  if (!ok) { s.counts.limited++; return respond(s, a, "error"); }
  enqueue(s, a);
}
function respond(s: Sim, a: Attempt, result: "fresh" | "stale" | "error") {
  hop(s, a.user, result === "error" ? "refused" : "answered");
  if (a.closed) return; // The client stopped waiting, so this answer reaches nobody.
  a.closed = true;
  if (result === "error") return retry(s, a.user);
  if (result === "stale") { s.counts.stale++; s.open.stale++; }
  settle(s, a.user, s.now - a.user.start <= SLO.withinMs);
}
/** Exponential backoff with full jitter spreads retries out. It does not reduce how many there are: the budget does that. */
function retry(s: Sim, u: User) {
  if (s.on.retry === "none" || u.attempts >= s.cfg.attempts) return settle(s, u, false);
  if (s.on.budget && !spend(s.retryBudget)) { s.counts.retryDenied++; return settle(s, u, false); }
  s.counts.retries++;
  const wait = s.on.retry === "fixed" ? FIXED_MS : draw(s.seed, 5, u.id, u.attempts) * Math.min(BACKOFF_MAX, BACKOFF_MS * 2 ** u.attempts);
  at(s, wait, { type: "retry", u });
}
function settle(s: Sim, u: User, good: boolean) {
  s.counts[good ? "good" : "bad"]++; s.open[good ? "good" : "bad"]++;
  if (u.kind === "checkout") s.open[good ? "checkoutGood" : "checkoutBad"]++;
  if (!good) s.open.spent += 1 / ((1 - SLO.target) * CONFIG.rate * 3600);
  s.open.lat.push(s.now - u.start);
}

// ---- Service tier --------------------------------------------------------------------------------------------------
function enqueue(s: Sim, a: Attempt) {
  let best = 0;
  const load = (r: Replica) => waiting(r) + r.slots.filter(Boolean).length;
  for (let i = 1; i < s.replicas.length; i++) if (load(s.replicas[i]) < load(s.replicas[best])) best = i;
  const r = s.replicas[best], kind = a.user.kind;
  const full = s.on.bulkhead ? r.queue[kind].length >= s.cfg.queueLimit / 2 : waiting(r) >= s.cfg.queueLimit;
  if (s.on.bounded && full) { s.counts.full++; return refuse(s, a); }
  hop(s, a.user, "to-service", best);
  inside(s, 1);
  r.queue[kind].push(a);
  dispatch(s, best);
}
/** Browsing can be answered from the last good copy. A checkout never is: a stale answer about money is a wrong answer. */
function refuse(s: Sim, a: Attempt) {
  const seen = s.cache.get(a.user.key);
  respond(s, a, s.on.fallback && a.user.kind === "browse" && seen !== undefined && s.now - seen <= STALE_MS ? "stale" : "error");
}
function dispatch(s: Sim, i: number) {
  const r = s.replicas[i];
  for (let slot = r.slots.indexOf(null); slot >= 0; slot = r.slots.indexOf(null)) {
    const a = next(s, r);
    if (!a) return;
    r.slots[slot] = a;
    at(s, exponential(s.cfg.localMs, draw(s.seed, 6, a.user.id, a.user.attempts)), { type: "local-done", a, r: i, slot });
  }
}
/** Chooses what a free worker does next, and throws away work that is no longer worth doing. */
function next(s: Sim, r: Replica): Attempt | null {
  const leave = (kind: Kind) => { const a = r.queue[kind].shift()!; inside(s, -1); return a; };
  for (const kind of KINDS) {
    const q = r.queue[kind], target = SHED.target[kind];
    while (q.length) {
      if (s.on.deadline && s.now >= q[0].start + s.cfg.clientTimeout) { s.counts.expired++; respond(s, leave(kind), "error"); continue; }
      // As in CoDel, a queue is only bad if its wait stays high. A short burst that drains is left alone.
      const late = s.now - q[0].enq > target;
      r.above[kind] = late ? r.above[kind] ?? s.now : null;
      if (s.on.shed && late && s.now - r.above[kind]! > SHED.afterMs) { s.counts.shed++; refuse(s, leave(kind)); continue; }
      break;
    }
    if (!q.length) r.above[kind] = null;
  }
  const room = (kind: Kind) => !s.on.bulkhead || r.slots.filter((x) => x?.user.kind === kind).length < bulkheadSize(s);
  const [checkout, browse] = KINDS.map((k) => (r.queue[k].length && room(k) ? r.queue[k][0] : null));
  if (!checkout || !browse) return (checkout ?? browse) && r.queue[checkout ? "checkout" : "browse"].shift()!;
  return r.queue[s.on.shed || checkout.order < browse.order ? "checkout" : "browse"].shift()!;
}
function release(s: Sim, i: number, slot: number, a: Attempt) {
  const kind = a.closed ? "wasted" : "useful";
  s.counts[kind]++; s.open[kind]++;
  s.replicas[i].slots[slot] = null;
  inside(s, -1); s.left++; s.timeInside += s.now - a.enq;
}

// ---- Dependencies --------------------------------------------------------------------------------------------------
function callDependency(s: Sim, a: Attempt, r: number, slot: number) {
  const b = s.replicas[r].breakers[a.user.kind];
  const c: Call = { a, r, slot, done: false, epoch: null };
  if (s.on.breaker) {
    const was = b.state;
    c.epoch = allow(b, s.now);
    if (was !== b.state) say(s, "warn", `Breaker ${r + 1} is half-open and testing`);
    if (c.epoch === null) { s.counts.shortCircuit++; release(s, r, slot, a); refuse(s, a); return dispatch(s, r); }
  }
  s.counts.calls++;
  launch(s, c, 0);
  // The time the client has left travels with the call, so nobody keeps working past it.
  const limit = Math.min(s.on.breaker ? CALL_TIMEOUT : Infinity, s.on.deadline ? a.start + s.cfg.clientTimeout - s.now : Infinity);
  if (Number.isFinite(limit)) at(s, Math.max(0, limit), { type: "call-timeout", c });
  if (s.on.hedge) at(s, HEDGE_MS, { type: "hedge", c });
}
function launch(s: Sim, c: Call, copy: number) {
  const d = s.deps[c.a.user.kind];
  if (d.busy < s.cfg.depSlots) startDependency(s, d, c, copy); else d.queue.push({ c, copy });
}
function startDependency(s: Sim, d: Dependency, c: Call, copy: number) {
  const { id, kind, attempts } = c.a.user;
  d.busy++;
  hop(s, c.a.user, "to-dependency", c.r);
  const slow = (kind === "browse" && isSlow(s) ? s.cfg.slowFactor : 1) * (draw(s.seed, 8, id, attempts, copy) < s.cfg.hiccup ? 8 : 1);
  at(s, exponential(s.cfg.depMs * slow, draw(s.seed, 7, id, attempts, copy)), { type: "dep-done", c });
}
/** A second copy of a slow call. Held to 5% of calls, because hedging everything during a slowdown doubles the load. */
function hedge(s: Sim, c: Call) {
  if (c.done || s.counts.hedges >= s.counts.calls * 0.05) return;
  s.counts.hedges++;
  launch(s, c, 1);
}
function dependencyDone(s: Sim, c: Call) {
  const d = s.deps[c.a.user.kind];
  d.busy--; d.served++;
  while (d.queue.length && d.busy < s.cfg.depSlots) { const q = d.queue.shift()!; if (!q.c.done) startDependency(s, d, q.c, q.copy); }
  if (!c.done) finishCall(s, c, true);
}
function finishCall(s: Sim, c: Call, ok: boolean) {
  c.done = true;
  const b = s.replicas[c.r].breakers[c.a.user.kind], was = b.state;
  if (c.epoch !== null) record(b, c.epoch, s.now, ok);
  if (was !== b.state) say(s, b.state === "open" ? "bad" : "good", `Breaker ${c.r + 1} ${b.state === "open" ? "opened: calls to recommendations stop" : "closed: calls resume"}`.replace("recommendations", c.a.user.kind === "browse" ? "recommendations" : "payments"));
  release(s, c.r, c.slot, c.a);
  if (ok) { if (c.a.user.kind === "browse") s.cache.set(c.a.user.key, s.now); respond(s, c.a, "fresh"); } else refuse(s, c.a);
  dispatch(s, c.r);
}

// ---- Measurement ---------------------------------------------------------------------------------------------------
function sample(s: Sim) {
  const { lat, ...o } = s.open;
  s.samples.push({ ...o, t: s.now, p99: percentile([...s.lastLat, ...lat], 0.99), queued: s.replicas.reduce((n, r) => n + waiting(r), 0) });
  s.lastLat = lat;
  s.open = emptySample(s.now, o.spent);
  for (const a of ALERTS) {
    const now = firing(s.samples, a);
    if (now !== !!s.alerts[a.name]) say(s, now ? "bad" : "good", `${a.name} alert ${now ? "fired" : "cleared"}: burn rate over ${a.rate}`.replace(now ? "" : /: burn.*/, ""));
    s.alerts[a.name] = now;
  }
  if (s.slow && s.now >= s.slow.to && s.now - SAMPLE_MS < s.slow.to) say(s, "good", "Recommendations is back to full speed");
  at(s, SAMPLE_MS, { type: "sample" });
}
/** Totals over the last `n` samples. */
export function recent(s: Sim, n = 6) {
  const xs = s.samples.slice(-n), sum = (k: keyof Sample) => xs.reduce((a, x) => a + x[k], 0), share = (a: number, b: number) => (a + b ? a / (a + b) : 1);
  const seconds = (xs.length * SAMPLE_MS) / 1000 || 1;
  return { goodput: sum("good") / seconds, success: share(sum("good"), sum("bad")), checkout: share(sum("checkoutGood"), sum("checkoutBad")), wasted: 1 - share(sum("useful"), sum("wasted")), attempts: sum("attempts") / seconds, p99: xs.at(-1)?.p99 ?? 0, queued: xs.at(-1)?.queued ?? 0, budgetLeft: Math.max(0, 1 - (xs.at(-1)?.spent ?? 0)) };
}
