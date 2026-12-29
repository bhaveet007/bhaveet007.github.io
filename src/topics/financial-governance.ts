import type { Area } from "./types";

export default {
  slug: "financial-governance", title: "Financial governance", rail: "money",
  intro: "Financial records have to answer hard questions later: what was known, when, who changed it and who agreed. That has to be designed in from the start.",
  demo: "own",
  groups: [
    { name: "Which date, which truth", topics: [
      ["Source of truth", "Name one owning system for each fact. Copies are fine if they can be rebuilt from it and are never edited directly."],
      ["Business date versus event timestamp", "A payment at 00:10 may belong to yesterday's books. Store both, and derive the business date once, from a cut-off rule."],
      ["Effective time versus processing time", "Effective time is when a fact was true in the world; processing time is when the system learned it. Late news separates the two."],
      ["Bitemporal data modelling", "Store both time ranges on each row. You can then reproduce last month's report exactly, and also run it with today's corrections."],
      ["Immutable audit history", "Append changes and never overwrite. Hash-chaining the records makes tampering visible, provided the latest hash is kept somewhere else."],
      ["Data lineage", "Record which inputs and code version produced each figure, so a wrong source file leads straight to every report it touched."],
    ] },
    { name: "Who may do what", topics: [
      ["Maker-checker controls", "One person proposes, another approves, and the system enforces that they differ. Approval must be tied to the exact version reviewed."],
      ["Four-eyes approval workflow design", "Any edit after approval resets it. Add expiry, limits by amount and a cover for absent approvers, or people will share logins."],
      ["Segregation of duties", "Nobody should both create a payee and pay it. Check combinations of roles, since each may look harmless alone."],
      ["Access logging", "Record who viewed sensitive data, not only who changed it. Keep these logs where the people being logged cannot alter them."],
    ] },
    { name: "Protecting data", topics: [
      ["PII and financial-data protection", "Collect less, encrypt, tokenise and mask by default. Logs, exports and test databases are the usual places it leaks from."],
      ["Retention and legal hold", "Delete on schedule, but a legal hold overrides deletion. Privacy requests may conflict with financial record rules, so document which wins."],
      ["PCI DSS and SOC 2 controls", "PCI DSS sets card data rules, and tokenising shrinks what is in scope. SOC 2 reports on whether your stated controls work."],
      ["RBI data localisation", "Payment system data must be stored only in India. Processing abroad is allowed, with the data deleted there and returned within the set time."],
    ] },
    { name: "Keeping it honest", topics: [
      ["Reconciliation SLAs", "Set how soon breaks must be found and cleared, by age and value. A break left for a month is much harder to explain."],
      ["Operational exception management", "Every exception needs an owner, a reason code and a deadline. Counting repeat reasons shows which cause to fix."],
      ["Data quality checks and alerts", "Test completeness, uniqueness, ranges and freshness before publishing. A job that succeeds with zero rows is a common silent failure."],
    ] },
  ],
} satisfies Area;
