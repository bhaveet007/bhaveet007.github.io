import type { BuildMeta } from "../types.ts";
export default {
  slug: "overload-control", name: "Stopping one slow service from taking down the rest", rail: "traffic",
  problem: "A slowdown of a few seconds makes clients retry. The retries become the overload, and the system stays down long after the cause has gone.",
  summary: "A discrete-event simulation models clients, a gateway, a service tier with real queues and two dependencies. Each protection against overload is a separate piece you can switch on and compare with an unprotected copy that serves the same users.",
  tryThis: [
    "Look at the left side. The slowdown is over, but every worker is still busy with requests whose clients have left.",
    "Press All off, wait until your side collapses in the next slowdown, then switch on only Load shedding. It recovers within seconds, and a retry budget alone would not.",
    "Press Backoff only and slow recommendations again. Waiting longer between retries does not reduce how many there are, so it stays down.",
    "Set the rate limit to Split evenly. Users are refused in normal traffic, because one gateway gets most of it.",
  ],
  decisions: [
    ["Random numbers tied to the request, not to the order", "Each service time depends on the seed and the request's own number. Both sides see the same luck, so any difference comes from the protections."],
    ["A retry budget as well as backoff", "Backoff spreads retries out but does not reduce them. The budget lets retries add at most 10% to traffic over time."],
    ["Shed on how long requests wait, not on queue length", "A short queue can be slow and a long one can be fast. As in CoDel, only a wait that stays high counts as overload."],
    ["Leased tokens for the shared rate limit", "Each gateway takes a few tokens at a time from one bucket. It can let through slightly too few requests, but never too many."],
    ["Late results do not count for the breaker", "A slow call that began before the breaker opened says nothing about recovery, so results carry the breaker's epoch."],
    ["Checkout never falls back to saved data", "An old list of recommendations is fine. An old answer about a payment is wrong."],
  ],
  limits: [
    "Everything is simulated: there are no real servers, sockets or threads, and network time between parts is zero.",
    "Alert windows are 720 times shorter than for a 30 day objective, so an hour becomes 5 seconds.",
    "Waits, limits and thresholds are fixed values that suit this system. Real ones need to be measured.",
    "A circuit breaker on its own recovers with some seeds and not others. The tests record that.",
  ],
  topics: ["Metastable failures", "Metastable Failures in Distributed Systems (2021)", "Metastable failure recovery", "Retries with exponential backoff and jitter", "Retry budgets", "Network timeouts and retry amplification", "Timeouts and deadline propagation", "Circuit breakers", "Bulkheads", "Load shedding", "Admission control", "Rate limiting", "Distributed rate limiter", "Backpressure and bounded concurrency", "Tail at scale: hedged requests", "Graceful degradation", "SLI, SLO, SLA, error budgets", "Multi-window burn-rate alerts", "Little's law for capacity", "Cascading failure analysis"],
  excerpt: `for (const kind of KINDS) {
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
return r.queue[s.on.shed || checkout.order < browse.order ? "checkout" : "browse"].shift()!;`,
} satisfies BuildMeta;
