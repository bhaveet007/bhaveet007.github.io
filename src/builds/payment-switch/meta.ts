import type { BuildMeta } from "../types";
export default {
  slug: "payment-switch",
  name: "What to do when a payment might have worked",
  rail: "money",
  problem: "A provider times out, nobody knows whether the money moved, and retrying can charge the customer twice.",
  summary: "This switch treats a timeout as an unknown result, not a failure. It asks the provider, listens for a signed webhook, or waits for the day-end file before it tries anyone else. A second switch that simply retries runs beside it with the same payments.",
  tryThis: ["Raise lost replies on every provider, send 10 payments, and compare the two totals at the top.", "Select an unknown payment and read its timeline. The upright mark shows when the money really moved.", "Start an outage at one provider and watch traffic move to the others.", "Send 10 payments, crash the switch at once, and see how many the sweeper rescues. Then reconcile."],
  decisions: [["Unknown is its own state", "A payment cannot start another attempt while an earlier one might have worked. That one rule prevents double charges."], ["\"No record\" is not believed at once", "The request may still be on its way. The switch waits until the provider would refuse to start it, then asks again."], ["Retries depend on the kind of failure", "A declined card stops. A busy provider is tried again after a growing wait. An unreachable one is replaced."], ["All evidence goes through one function", "Replies, webhooks, status enquiries and files can arrive in any order. The first one settles the attempt and the rest change nothing."], ["The sweeper trusts only stored state", "Timers die with the process. Any payment whose next step is overdue gets picked up again."]],
  limits: ["The providers, network and files are simulated, and time runs at twice normal speed.", "It assumes each provider refuses to start a charge more than 8 seconds after it was sent. A real switch needs that promise in writing, or a way to cancel by key.", "State lives in memory. A real switch writes each attempt to a database before calling out.", "Refunds are for the full amount, and chargebacks and settlement are not covered."],
  topics: ["Payment intent and payment attempt", "External provider integration", "Provider idempotency", "Timeout with unknown outcome", "Status enquiry and recovery", "Webhook authentication and deduplication", "Out-of-order events", "Retry policy by error class", "Routing and failover across providers", "Reconciliation files and reports", "End-to-end traceability", "Payment state machine design", "Stuck payment sweeper jobs", "Webhooks and signature verification", "Retries with exponential backoff and jitter", "Circuit breakers", "Partial failure", "Replay attacks"],
  excerpt: `function timedOut(s: Switch, p: Payment, a: Attempt) {
  if (a.state !== "sent") return;
  const x = providerOf(s, a);
  report(s, x, false);
  if (s.mode === "naive") {
    Object.assign(a, { state: "failed", error: "timeout", settledAt: s.now });
    say(s, p, \`\${x.name} timed out. Assumed it failed and retried\`, "bad");
    plan(s, p, 1, "dispatch");
    return;
  }
  a.state = "unknown"; a.error = "timeout";
  if (move(s, p, "unknown")) say(s, p, \`\${x.name} timed out. The money may have moved, so nothing is retried yet\`, "warn");
  p.enquiries = 0; plan(s, p, 800, "enquire");
}`,
} satisfies BuildMeta;
