import type { BuildMeta } from "../types";

export default {
  slug: "ai-gateway", name: "One door to many AI models", rail: "ai",
  problem: "AI features break when a provider goes down, costs run away, one customer uses everyone's quota, and private data or unsafe actions slip through.",
  summary: "A gateway that every model request passes through. It hides personal data, answers repeats from a cache, shares capacity fairly, moves around outages and records what each request cost. Actions that move money stop until a person approves them. The models are simulated.",
  tryThis: [
    "Take the busiest model down. Watch its circuit open and requests fall back to another model.",
    "Turn off the fair queue, then flood from one tenant. The others start to wait.",
    "Send the disguised injection. The screen misses it, but the refund still stops for a person.",
    "Release prompt v2, then v4. One fails the checks and the other is rolled back for its cost.",
  ],
  decisions: [
    ["Permissions stop attacks, not text matching", "The injection screen is a hint and is easy to get past. What protects the money is an allow list per tenant, an amount limit and a person's approval."],
    ["Set money aside before each call", "The highest possible cost is held first and the real cost settled after. Retries and second calls therefore cannot push a tenant over its budget."],
    ["The cache checks the tenant first", "Answers from other tenants are removed before any similarity is measured. Stored text holds placeholders, never personal data."],
    ["Cancelled calls still cost money", "When a second model wins the race, the partial work of the first is charged. Hiding it would make hedging look free."],
    ["Everything is replayable", "A session is a seed and a list of commands. Running them again gives the same decisions, so a trace can be checked and not only read."],
  ],
  limits: [
    "No real model is called. Delays, errors, answers and prices are made up, and tools do nothing.",
    "Personal data is found by patterns for emails, card numbers and international phone numbers. Names and addresses are not detected.",
    "Similarity compares words and letters, not meaning. A production cache would use an embedding model, and could still return wrong answers.",
    "Everything runs in one page. Real quotas and circuits would need state shared between gateway servers.",
    "The audit chain uses a simple hash to show the idea. A real one needs a cryptographic hash and storage that cannot be edited.",
  ],
  topics: ["Model routing and fallbacks", "Rate limits and tenant quotas", "Latency, throughput, and cost per request", "Prompt injection and data leakage risks", "Agent tool permissions and sandboxing", "Human approval for consequential actions", "Auditability and reproducibility", "Model evaluation and regression testing", "Semantic caching", "Guardrails and red teaming", "Circuit breakers", "Retries with exponential backoff and jitter", "Timeouts and deadline propagation", "Tail at scale: hedged requests", "Privacy and tenant isolation in caches", "Prompt and model version registry", "Distributed inference gateway", "Cost attribution"],
  excerpt: `/** The only place money moves. The hold is released and the real cost is written once, to the ledger and both totals. */
function settle(w: World, r: Req, a: Attempt, status: Attempt["status"]) {
  const s = spec(a.model), t = w.tenants.find((x) => x.id === r.tenant)!, m = w.models.find((x) => x.id === a.model)!, share = Math.min(1, (w.now - a.start) / (a.end - a.start));
  const out = status === "ok" ? a.tokensOut : status === "cancelled" ? Math.floor(a.tokensOut * share) : 0;
  a.status = status; a.stopped = w.now; a.tokensOut = out;
  a.cost = status === "error" ? 0 : a.tokensIn * s.priceIn + out * s.priceOut;
  t.held -= a.hold; t.spent += a.cost; m.billed += a.cost;
  w.ledger.push({ req: r.id, attempt: a.n, tenant: r.tenant, model: a.model, nanos: a.cost });
  if (status === "ok") { m.seen += (w.now - a.start - m.seen) * 0.3; if (m.breaker !== "closed") log(w, r.id, "breaker", \`\${s.name} answered, so its circuit closes.\`); m.breaker = "closed"; m.fails = 0; m.probing = false; }
  else if (status === "cancelled") { m.probing = false; m.seen = Math.max(m.seen, m.seen + (w.now - a.start - m.seen) * 0.3); }
  else { m.fails++; m.probing = false; if (m.breaker === "trial" || (m.breaker === "closed" && m.fails >= 3)) { m.breaker = "open"; m.openedAt = w.now; log(w, r.id, "breaker", \`\${s.name} failed \${m.fails} times in a row. Its circuit opens for \${COOL_OFF / 1000} seconds.\`); } }
}`,
} satisfies BuildMeta;
