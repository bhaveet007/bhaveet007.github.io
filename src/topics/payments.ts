import type { Area } from "./types";

export default {
  slug: "payments", title: "Payments", rail: "money",
  intro: "A payment crosses several companies' systems, any of which may go silent. The work is in knowing what happened, and never charging twice while finding out.",
  demo: { href: "/builds/payment-switch", label: "Run the payment switch" },
  groups: [
    { name: "The payment lifecycle", topics: [
      ["Payment intent and payment attempt", "The intent is what the customer wants to pay; each attempt is one try. Keeping them apart allows retries without a second order."],
      ["Authorisation, capture, settlement and refund", "Authorisation reserves, capture claims, settlement moves the money later. Before capture you void; after settlement you refund, which is a new movement."],
      ["Payment state machine design", "List the allowed transitions and refuse the rest in one conditional update. Unknown must be a real state, not treated as failed."],
      ["Payout lifecycle", "A payout accepted by the bank can still be returned days later, for example for a closed account, so success is not quite final."],
      ["Split payments and marketplace payouts", "Record each party's share when the payment is made. Refunds then have to be recovered from sellers who may already be paid."],
      ["Mandates and recurring payments", "The customer approves limits once and later debits rely on it. Handle revoked mandates, failed debits and advance notice as normal events."],
      ["End-to-end traceability", "Store your ID, the provider's ID and the bank reference together. Support will be given any one of the three."],
    ] },
    { name: "Working with providers", topics: [
      ["External provider integration", "Translate each provider's codes into your own small set at the edge. Unknown codes should become pending, never success or failure."],
      ["Provider idempotency", "Send the same key for each retry of an attempt. Check how long the provider remembers it, because a later retry is a new charge."],
      ["Timeout with unknown outcome", "The money may have moved. Mark it pending and enquire; do not retry elsewhere until the first attempt is known to have failed."],
      ["Status enquiry and recovery", "Ask the provider by your own reference, with growing gaps. Not found soon after sending may only mean not found yet."],
      ["Stuck payment sweeper jobs", "A job finds payments pending too long and enquires again. It must be safe to run twice and must never invent an outcome."],
      ["Retry policy by error class", "Retry network faults with the same key. Do not retry a hard decline such as a closed account. Insufficient funds may work later."],
      ["Routing and failover across providers", "Choose by success rate, cost and method. Fail over only for attempts that surely did not reach the first provider."],
    ] },
    { name: "Webhooks and events", topics: [
      ["Webhook authentication and deduplication", "Verify the signature over the raw body and check its timestamp. Save the event ID before acting, because providers send repeats."],
      ["Out-of-order events", "Captured may arrive before authorised. Let state only move forward, or fetch the latest status instead of trusting arrival order."],
    ] },
    { name: "Rails and messages", topics: [
      ["UPI, IMPS, NEFT and RTGS flows", "UPI and IMPS credit almost at once, NEFT settles in half-hourly batches, and RTGS settles large payments one by one."],
      ["Card network messages, ISO 8583 and ISO 20022", "ISO 8583 packs fields behind compact bitmaps. ISO 20022 defines richer structured messages, usually XML, and converting back can lose detail."],
      ["3-D Secure and network tokenisation", "3-D Secure has the issuer authenticate the buyer and can shift fraud liability. Tokens replace the card number and survive a reissued card."],
    ] },
    { name: "Risk, disputes and operations", topics: [
      ["Fraud and risk checks", "Score before authorisation within a tight time limit. Decide beforehand whether a scoring timeout lets the payment through or holds it."],
      ["Chargebacks and disputes", "The issuer can take money back months later. Evidence has deadlines, so keep delivery proof and customer consent easy to find."],
      ["Reconciliation files and reports", "Match your records to the provider's file by reference and amount, and expect fees taken net and items that slip to the next day."],
      ["Operational queues and manual review", "Send unclear cases to people with the context attached. Limit what each can change, and record every decision with its reason."],
    ] },
  ],
} satisfies Area;
