export type Service = { id: string; name: string; x: number; y: number; does: string; api: string; owns: string; store: string; publishes: string; consumes: string; fails: string };
const s = (id: string, name: string, x: number, y: number, does: string, api: string, owns: string, store: string, publishes: string, consumes: string, fails: string): Service => ({ id, name, x, y, does, api, owns, store, publishes, consumes, fails });
export const services: Service[] = [
  s("gateway", "API gateway", 260, 0, "Authenticates callers, limits rates and adds a correlation ID.", "Public HTTPS", "Nothing", "None", "None", "None", "Runs as several instances. If one fails, the load balancer stops using it."),
  s("user", "User service", 0, 110, "Profiles, KYC status and permissions.", "GET /users/{id}", "Users", "PostgreSQL", "user.verified", "None", "Callers use a cached profile for a short time."),
  s("order", "Order service", 260, 110, "Accepts orders once and records them safely.", "POST /orders + Idempotency-Key", "Orders, outbox", "PostgreSQL", "order.placed", "order.settled, order.rejected", "A client retry with the same key returns the first result."),
  s("portfolio", "Portfolio", 520, 110, "Shows holdings and their current value.", "GET /portfolio", "A read model", "Redis, PostgreSQL", "None", "ledger.updated", "Serves the last known view, with its timestamp."),
  s("kafka", "Kafka", 260, 220, "Keeps an ordered, replayable record of events.", "Topics", "Event log", "Replicated disk", "All events", "All events", "Replicas take over. Producers keep events in their outbox meanwhile."),
  s("ledger", "Ledger", 0, 330, "Double-entry record of every movement of money.", "Events only", "Entries, balances", "PostgreSQL", "ledger.updated", "order.placed", "Stops rather than guess. Lag grows and nothing is lost."),
  s("settlement", "Settlement", 260, 330, "Completes trades with outside parties.", "Partner API client", "Settlement state", "PostgreSQL", "order.settled, order.rejected", "ledger.updated", "Retries with backoff, then opens a circuit breaker."),
  s("analytics", "Analytics", 520, 330, "Reports and insights, kept apart from customer traffic.", "Internal queries", "Aggregates", "Column or search store", "None", "All events", "Can fall behind safely and catch up by replay."),
  s("postgres", "PostgreSQL", 130, 440, "The source of truth. Each service owns its own schema.", "SQL", "Transactional data", "Disk + WAL", "None", "None", "A standby is promoted. Writes pause while that happens."),
  s("redis", "Redis", 390, 440, "Hot reads and short-lived state.", "Commands", "Nothing permanent", "Memory", "None", "None", "Reads fall through to PostgreSQL, with limits to protect it."),
];
export const links: [string, string][] = [["gateway", "user"], ["gateway", "order"], ["gateway", "portfolio"], ["user", "kafka"], ["order", "kafka"], ["kafka", "portfolio"], ["kafka", "ledger"], ["kafka", "settlement"], ["kafka", "analytics"], ["ledger", "postgres"], ["settlement", "postgres"], ["portfolio", "redis"]];
export type Health = "degraded" | "down" | "protected";
export type Scenario = { id: string; name: string; steps: { note: string; state: Record<string, Health> }[]; pattern: string };
export const scenarios: Scenario[] = [
  { id: "unavailable", name: "Service unavailable", pattern: "Circuit breaker", steps: [
    { note: "Portfolio stops responding. Requests to it start to pile up at the gateway.", state: { portfolio: "down", gateway: "degraded" } },
    { note: "The gateway's circuit breaker opens and fails those calls at once, freeing its connections.", state: { portfolio: "down", gateway: "protected" } },
    { note: "Orders carry on as normal. Customers see their last known portfolio with a timestamp.", state: { portfolio: "degraded", gateway: "protected", order: "protected" } },
    { note: "The breaker lets one test request through. It succeeds, so traffic returns.", state: {} } ] },
  { id: "lag", name: "Kafka consumer lag", pattern: "Backpressure and scaling out", steps: [
    { note: "The ledger slows down and events queue up in its partitions.", state: { ledger: "degraded", kafka: "degraded" } },
    { note: "Orders are still accepted. Kafka holds the backlog, and an alert fires on lag.", state: { ledger: "degraded", kafka: "protected", order: "protected" } },
    { note: "More ledger consumers start, up to one per partition, and the backlog shrinks.", state: { ledger: "protected" } },
    { note: "Lag is back to normal. Balances were late, but never wrong.", state: {} } ] },
  { id: "database", name: "Database failure", pattern: "Failover and transactional outbox", steps: [
    { note: "The PostgreSQL primary dies. Writes fail.", state: { postgres: "down", ledger: "degraded", settlement: "degraded", order: "degraded" } },
    { note: "Consumers stop committing offsets, so their events stay in Kafka.", state: { postgres: "down", ledger: "protected", settlement: "protected", kafka: "protected", order: "degraded" } },
    { note: "A standby is promoted. Orders and their outbox rows were saved together, so neither is missing.", state: { postgres: "protected", order: "protected" } },
    { note: "Consumers resume from their last offset. Reconciliation confirms that the totals match.", state: {} } ] },
  { id: "duplicate", name: "Duplicate transaction", pattern: "Idempotency", steps: [
    { note: "A customer taps Pay twice on a slow connection. Two identical requests arrive.", state: { gateway: "degraded" } },
    { note: "Both carry the same idempotency key. A unique index lets only the first insert through.", state: { order: "protected", postgres: "protected" } },
    { note: "The second request gets the first one's result. One order, one debit.", state: { order: "protected" } } ] },
  { id: "timeout", name: "Network timeout", pattern: "Retries with backoff and reconciliation", steps: [
    { note: "Settlement calls a partner and hears nothing back. The trade may or may not have gone through.", state: { settlement: "degraded" } },
    { note: "It retries with the same reference, waiting longer each time with some randomness.", state: { settlement: "protected" } },
    { note: "Still unsure, it asks the partner for the status instead of guessing.", state: { settlement: "protected" } },
    { note: "Daily reconciliation compares both sides and catches anything left over.", state: { ledger: "protected" } } ] },
  { id: "exhausted", name: "Retry exhaustion", pattern: "Saga with compensation", steps: [
    { note: "Settlement has used all its retries for one order.", state: { settlement: "down" } },
    { note: "The event moves to a dead-letter queue, so the orders behind it aren't blocked.", state: { settlement: "degraded", kafka: "protected" } },
    { note: "The saga compensates. Settlement publishes order.rejected and the ledger posts a reversing entry.", state: { ledger: "protected", order: "protected" } },
    { note: "The customer's money is released and they are told. An engineer reviews the dead letter.", state: {} } ] },
];
export const patterns: [string, string][] = [
  ["Circuit breaker", "Stops calling a dependency that keeps failing, then tests it now and then."], ["Retries", "Only for operations that are safe to repeat, with growing delays, randomness and a limit."],
  ["Idempotency", "The same request has the same effect whether it arrives once or five times."], ["Saga", "A long process split into local transactions, each with a way to undo it."],
  ["Transactional outbox", "Saves the change and the event in one transaction, then publishes the event."], ["CQRS", "Separate models for writing and reading, so each can be shaped for its job."],
  ["Eventual consistency", "Views may lag behind the truth for a moment. The interface should say so."], ["Reconciliation", "Regularly compares independent records and flags every difference."], ["Observability", "Metrics show that something is wrong, traces show where, and logs show why."],
];
export const outbox = `BEGIN;
INSERT INTO orders (id, account_id, amount, idempotency_key)
VALUES ($1, $2, $3, $4);
INSERT INTO outbox (event_type, payload)
VALUES ('order.placed', $5);
COMMIT;
-- A relay publishes outbox rows to Kafka and marks them sent.
-- It may send one twice, so consumers are idempotent.`;
