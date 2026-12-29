import type { Area } from "./types";

export default {
  slug: "ledger", title: "Ledger", rail: "money",
  intro: "A ledger is the record that says who has what. It must balance after every crash, retry and correction, and explain how each number came to be.",
  demo: { href: "/builds/ledger", label: "Run the ledger" },
  groups: [
    { name: "Accounting basics", topics: [
      ["Double-entry accounting principles", "Every movement is recorded in at least two accounts, and debits equal credits. An error on one side then shows up as an imbalance."],
      ["Debit and credit semantics", "Debit does not mean decrease. It raises assets and expenses and lowers liabilities, so a customer's deposit is a credit in the bank's books."],
      ["Chart of accounts", "The agreed list of accounts everything is posted to. Too few hide detail, and too many make reports hard to keep consistent."],
      ["Account types and normal balances", "Assets and expenses normally carry debit balances; liabilities, equity and income carry credit ones. The opposite sign is worth an alert."],
      ["Journal entries and posting", "A journal entry groups lines that must balance together. Posting makes them count, and should be all lines or none."],
      ["Trial balance checks", "Sum all debits and all credits and compare. Passing does not prove correctness, since an entry to the wrong account still balances."],
      ["Escrow and FBO accounts", "One bank account holds money for many customers. The ledger tracks each share, and the shares must always add up to the bank balance."],
    ] },
    { name: "Balances and movement", topics: [
      ["Pending, available and ledger balances", "The ledger balance counts posted entries. Available subtracts holds, and is the one to check before letting money out."],
      ["Holds, reservations and releases", "A hold lowers the available balance without moving money. It needs an expiry, or an abandoned checkout locks funds for ever."],
      ["Two-phase transfers, pending then posted", "Reserve first, then post or void once the outside result is known. Exactly one of the two may ever succeed."],
      ["Atomic transfer between accounts", "Both sides must commit in one transaction. Lock accounts in a fixed order, or two opposite transfers can deadlock."],
      ["Idempotent posting", "A unique key on each entry makes a retry return the first result. Reject the same key arriving with a different amount."],
      ["Balance invariants", "Rules such as no overdraft must be enforced inside the posting transaction. Checking first and writing later lets two withdrawals both pass."],
    ] },
    { name: "Money as numbers", topics: [
      ["Decimal arithmetic", "Decimals represent 0.10 exactly, but division still has to round. State the scale and rounding mode instead of trusting defaults."],
      ["No binary floating point for money", "In binary floating point 0.1 + 0.2 is not 0.3. Store integer minor units or fixed-scale decimals so sums stay exact."],
      ["Currency minor units and precision", "The rupee has two decimal places, the yen none and the Kuwaiti dinar three. Never hard-code a division by 100."],
      ["Multi-currency accounting", "Each entry must balance within each currency. A conversion therefore passes through an exchange account that holds the open position."],
      ["FX rate source, timestamp and rounding", "Save the exact rate, its source and time with the entry. Post the rounding difference to its own account so nothing disappears."],
    ] },
    { name: "History and correction", topics: [
      ["Immutable ledger design", "Entries are never updated or deleted, only added to. Enforce it with database permissions, because a code convention will be bypassed one day."],
      ["Ledger as an append-only log", "Balances are a running total of the log and can be rebuilt from it. Snapshots keep reads fast."],
      ["Reversals versus compensating entries", "A reversal mirrors one entry exactly. A compensating entry fixes the net effect. Link either to the original so the reason is clear."],
      ["Corrections without rewriting history", "Reverse the wrong entry and post the right one, both dated today. Reports already sent can then still be reproduced."],
      ["Backdated entries and period close", "Keep the effective date apart from the posting date. After a period closes, post the adjustment in the open period and reference the old one."],
      ["Auditability and traceability", "From any balance you should reach its entries, and from each entry the request, person or job that caused it."],
      ["Reconciliation and suspense accounts", "Compare the ledger with bank records daily. Unexplained items sit in a suspense account, which should trend to zero and be aged."],
    ] },
    { name: "Scaling the ledger", topics: [
      ["Ledger sharding and account locality", "Keep accounts that often trade together on one shard. Transfers across shards need a two-step flow through a clearing account."],
      ["Hot account contention", "A fee account touched by every payment serialises them all on one row lock. Split it into sub-accounts and sum them on read."],
      ["Batching to relieve hot accounts", "Combine many postings into one balance update per batch. Throughput rises sharply; each posting waits a few milliseconds more."],
      ["TigerBeetle design ideas", "A database built only for debits and credits: fixed-size records, large batches and one ordered core instead of row locks."],
    ] },
  ],
} satisfies Area;
