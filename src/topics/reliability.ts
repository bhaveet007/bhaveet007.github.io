import type { Area } from "./types";

export default {
  slug: "reliability", title: "Reliability", rail: "traffic",
  intro: "Everything fails sometimes. Reliable systems limit how far a failure spreads, recover without heroics, and decide in advance how much failure is acceptable.",
  demo: { href: "/builds/overload-control", label: "Run the overload simulator" },
  groups: [
    { name: "Targets and budgets", topics: [
      ["Availability and durability", "Availability asks whether you can reach the data now, durability whether it still exists. An outage hurts for hours; lost data is permanent."],
      ["SLI, SLO, SLA and error budgets", "An SLI is measured, an SLO is the internal target, and an SLA is the contract. At 99.9%, 30 days allow about 43 minutes."],
      ["Error budget policy", "Agree before trouble what happens when the budget is spent, such as pausing risky releases. Without that, the number changes nothing."],
      ["Dependency budgets", "Five required services at 99.9% each give about 99.5% together. Make some optional, or demand more from each than you promise."],
    ] },
    { name: "Calls that behave", topics: [
      ["Timeouts and deadline propagation", "Pass the remaining time down the chain so nobody works on a request whose caller has already given up."],
      ["Retries with exponential backoff and jitter", "Backoff gives a struggling service room. Jitter matters as much, because clients that failed together would otherwise return together."],
      ["Retry budgets", "Limit retries to a share of traffic, such as 10%. Three attempts at each of three layers can become 27 calls at the bottom."],
      ["Hedged requests for tail latency", "Send a second copy if the first is slower than usual, say past p95, and take the first answer. Only safe for repeatable work."],
      ["Circuit breakers", "Stop calling a failing dependency for a while. Set the threshold on error rate with a minimum volume, or one failure at night trips it."],
      ["Bulkheads", "Split pools by dependency or customer so one exhausts only its share. The price is capacity that sits idle in quiet pools."],
    ] },
    { name: "Surviving overload", topics: [
      ["Load shedding", "Refuse excess work early and cheaply. Serving 80% of requests well beats serving all of them after the callers have timed out."],
      ["Admission control", "Decide at the door using priority and current concurrency, so critical requests get in while background jobs wait."],
      ["Rate limiting", "Caps each client's share for fairness. It does not protect against total overload when many clients each stay within their limit."],
      ["Graceful degradation", "Return a cached or simpler answer when a dependency fails. Exercise the fallback regularly, because unused paths tend to be broken."],
      ["Cascading failure analysis", "When one node dies its load moves to the others. If they lack headroom they fall too, so plan capacity for N minus one."],
      ["Metastable failure recovery", "Removing the trigger is not enough when retries sustain the overload. Cut load well below normal, let queues drain, then readmit gradually."],
    ] },
    { name: "Health and failover", topics: [
      ["Health checks and readiness", "Liveness restarts a process; readiness removes it from traffic. Checking a shared database in liveness can restart the whole fleet at once."],
      ["Failover and failback", "Failing over needs fencing so the old primary cannot write. Failing back is a second risky change, so plan it and do not rush."],
      ["Static stability", "Keep working on the last known state when the control plane is down, and hold spare capacity ready so recovery needs no new servers."],
      ["Multi-zone and multi-region resilience", "Zones protect against a building failing with little added latency. Regions protect against more, but synchronous writes across them are slow."],
      ["Correlated failure and blast radius", "Redundant copies do not help if one bad config reaches all of them. Split into cells and change them one at a time."],
      ["Failure-mode analysis", "For each component list how it can fail, how you would notice and what users see. Slow and wrong answers matter as much as crashes."],
    ] },
    { name: "Recovery", topics: [
      ["Disaster recovery", "Options run from restoring backups to running active-active. Each step cuts downtime and raises cost, so choose per system."],
      ["RPO and RTO", "RPO is how much recent data you can lose; RTO is how long you can be down. Hourly backups mean an RPO of up to an hour."],
      ["Backup, restore and restore testing", "A backup is unproven until restored. Replication is not a backup, since it copies an accidental delete just as faithfully."],
    ] },
    { name: "Practice and learning", topics: [
      ["Chaos engineering", "State what should stay normal, inject one failure in a limited scope, and compare. Begin where you expect it to pass."],
      ["Progressive delivery with canary and blue-green", "A canary exposes a few users and compares metrics. Blue-green switches everyone and rolls back quickly, but both share the database schema."],
      ["Incident response and postmortems", "Restore service first, find the cause later. A rollback that works is better than a diagnosis made while users wait."],
      ["Blameless postmortem writing", "Explain why each action made sense at the time, then fix the system. Every follow-up needs an owner and a date."],
    ] },
  ],
} satisfies Area;
