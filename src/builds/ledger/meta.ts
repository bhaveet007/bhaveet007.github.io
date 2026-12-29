import type { BuildMeta } from "../types";
export default {
  slug: "ledger",
  name: "A ledger that can't lose money",
  rail: "money",
  problem: "When transfers, retries, holds and corrections happen at the same time, stored balances slowly stop matching the money that really moved.",
  summary: "This is a double-entry ledger where the journal is the only source of truth. Entries are only ever added, each one balances, and each carries the hash of the one before it. Balances, holds and request keys are all rebuilt from that journal.",
  tryThis: ["Run the workers at once, then compare the ledger with the plain table of balances.", "Post a transfer, send the last request again, then reuse its key for another amount.", "Select the hold in the journal, capture half of it, and watch the available balance.", "Open Tamper, rewrite an entry with all its later hashes, and see which check still finds it."],
  decisions: [["Amounts are whole paise and cents", "Binary fractions cannot hold most decimal amounts. Conversion uses whole-number arithmetic, and whatever does not divide evenly is booked to a rounding account."], ["One function changes balances", "Live posting and rebuilding share it, so a rebuild cannot give a different answer."], ["Request keys are stored in the journal", "A retry that arrives after a crash is still recognised. The same key with a different body is refused, because it is a caller's bug."], ["Corrections are new entries", "A reversal swaps the sides of the original. The mistake and its fix both stay visible."], ["Some hashes live outside the journal", "Someone who can rewrite the whole chain can make it consistent again. They cannot change the copies kept elsewhere."]],
  limits: ["One process in one tab. There is no real disk, no replication and no sharding across machines.", "The journal is an array in memory. A real one needs a durable write before it answers.", "A rewritten entry that is newer than the last outside copy passes the hash check. The comparison of stored balances still catches it here.", "The exchange rate is fixed, and there is no period close or backdating."],
  topics: ["Double-entry accounting principles", "Debit/credit semantics", "Journal entries and posting", "Chart of accounts", "Account types and normal balances", "Pending, available, and ledger balances", "Holds, reservations, and releases", "Reversals versus compensating entries", "Immutable ledger design", "Idempotent posting", "Atomic transfer between accounts", "Multi-currency accounting", "FX rate source, timestamp, and rounding", "Currency minor units and precision", "Balance invariants", "Hot account contention", "Two-phase transfers (pending then posted)", "Ledger as an append-only log", "Trial balance checks", "Batching to relieve hot accounts"],
  excerpt: `const digestOf = (body: unknown[]) => sha256(JSON.stringify(body));
/** Runs \`write\` at most once per key. A repeat gets the first answer, and a key reused for something else is refused. */
function once(s: Ledger, key: string, body: unknown[], write: (keys: Key[]) => Result): Result {
  const digest = digestOf(body), seen = s.keys.get(key);
  if (!seen) return write([{ key, digest }]);
  if (seen.digest !== digest) return refuse(s, "key-reused", \`Key \${key} was already used for a different request (entry \${seen.seq}).\`);
  return { ok: true, state: s, entry: s.journal[seen.seq - 1], replayed: true };
}

export type Expected = Record<string, number>;
/** \`expected\` holds the account versions the caller based its decision on. If any has moved, the caller must read again. */
export const transfer = (s: Ledger, t: Transfer, expected: Expected = {}): Result => once(s, t.key, transferBody(t), (keys) => {
  const moved = Object.keys(expected).find((id) => balance(s, id).version !== expected[id]);
  if (moved) return refuse(s, "conflict", \`\${account(s, moved)?.name} changed since it was read.\`);
  return commit(s, { kind: "transfer", note: t.note, keys, post: pair(t) });
});`,
} satisfies BuildMeta;
