import type { Area } from "./types";

export default {
  slug: "scalability", title: "Scalability patterns", rail: "traffic",
  intro: "Growth puts strain on servers, on data and on teams. These patterns split the work so that each part can grow or fail without taking the others with it.",
  demo: "own",
  groups: [
    { name: "Drawing boundaries", topics: [
      ["Modular monolith versus microservices", "Modules in one deployable keep calls fast and transactions simple. Split when teams or parts need to release or scale separately."],
      ["Service decomposition", "Split by business capability, not by technical layer. If two services must always deploy together, they are one service with a network inside."],
      ["Domain-driven design", "Model the software in the words the business uses. It pays off where rules are complex and is heavy for plain data entry."],
      ["Bounded contexts", "A customer means different things to billing and support. Let each keep its own model and translate at the border."],
      ["Aggregates and invariants", "An aggregate is the group of objects one transaction must keep correct. Keep it small, or unrelated updates will block each other."],
      ["Strangler migration", "Route one feature at a time from the old system to the new behind a proxy. Budget for finishing, since running both is costly."],
      ["Data mesh", "Domain teams publish their data as maintained products on a shared platform. Without common standards it becomes many silos."],
    ] },
    { name: "Connecting services", topics: [
      ["Synchronous request chains", "Latency adds up and availability multiplies along the chain. Four calls at 99.9% give about 99.6% before your own faults."],
      ["Asynchronous workflows", "Accept, queue and finish later. The caller is freed, but you now need status, retries and a way to report failure."],
      ["API gateway and BFF", "A gateway handles shared concerns such as authentication and limits. A backend for frontend shapes responses for one client; keep business rules out of both."],
      ["Service discovery", "Clients find live instances through a registry or DNS. Cached entries go stale, so callers still need to retry elsewhere."],
      ["Saga orchestration and choreography", "Each step has a compensating step instead of one big transaction. A coordinator makes the flow visible; events alone make it hard to follow."],
      ["Sidecar and ambassador patterns", "A helper process beside the app handles TLS, retries or outbound calls in any language. Every instance pays for its memory and an extra hop."],
      ["Scatter-gather", "Query all shards in parallel and merge. The slowest shard sets the latency, so allow partial results or hedge slow calls."],
      ["Backends for data-heavy fan-out", "Batch lookups by shard, cap parallelism and precompute popular results. One page load should not become hundreds of single-row queries."],
    ] },
    { name: "Adding capacity", topics: [
      ["Horizontal and vertical scaling", "A bigger machine needs no code changes and has a ceiling. More machines go further but bring coordination and partial failure."],
      ["Stateless services", "Keep session state in a shared store or signed token so any instance can serve any request and be replaced freely."],
      ["Load balancing", "Round robin ignores slow servers. Picking two at random and taking the less busy one is cheap and avoids most pile-ups."],
      ["Autoscaling signals", "CPU suits compute work, while queue age or concurrency suits waiting work. Scale up quickly and down slowly to avoid flapping."],
      ["Serverless trade-offs", "Pay per use and scale to zero, in exchange for cold starts, time limits and the risk of exhausting database connections."],
    ] },
    { name: "Splitting data", topics: [
      ["Sharding and partitioning", "Choose a key that spreads load and matches common queries. Changing it later means moving the data while it is live."],
      ["Read replicas", "They add read capacity, not write capacity. Replication lag means a user may not see their own update unless routed to the primary."],
      ["Hotspot mitigation", "Split a hot key into sub-keys and combine on read, or cache it. Adding shards alone leaves the single key where it was."],
      ["Geo-partitioning", "Store each user's rows near them for speed and legal residency. Queries that cross regions and users who move become the hard cases."],
      ["CQRS", "Build separate read models shaped for each query. Worth it when reads and writes differ greatly, otherwise it is two models to maintain."],
      ["Event sourcing", "Appending changes scales writes and keeps history. Reads need projections, and rebuilding one from years of events takes planning."],
    ] },
    { name: "Limiting the damage", topics: [
      ["Cell-based architecture", "Run many small complete copies of the stack, each serving some customers. A fault stays in one cell; the thin router becomes critical."],
      ["Shuffle sharding", "Give each customer a random pair or more of workers. Few customers share the same full set, so one bad customer rarely takes others down."],
      ["Multi-tenancy models", "Shared tables are cheapest, separate databases isolate best. Many products pool small tenants and give large ones their own."],
      ["Multi-region architecture", "Decide where each piece of data is written before anything else. Stateless servers in more regions are the easy part."],
      ["Active-active versus active-passive", "Active-active uses all capacity but must resolve conflicting writes. Active-passive is simpler, yet the standby may fail when first needed."],
      ["Control plane versus data plane", "The control plane changes configuration, the data plane serves traffic. Serving should continue on the last good configuration if control is down."],
    ] },
  ],
} satisfies Area;
