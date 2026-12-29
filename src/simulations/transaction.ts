export type Balances = { A: number; B: number };
export type Tx = { step: number; useTx: boolean; fail: boolean; saved: Balances; pending: Balances; status: "ready" | "running" | "committed" | "rolled back" | "corrupted"; note: string };
export const AMOUNT = 2000, START: Balances = { A: 10000, B: 5000 };
export const total = (b: Balances) => b.A + b.B;
export const create = (useTx = true, fail = false): Tx => ({ step: 0, useTx, fail, saved: START, pending: START, status: "ready", note: "Nothing has run yet." });
export const over = (t: Tx) => !["ready", "running"].includes(t.status);

/** Steps: 1 BEGIN, 2 debit A, 3 credit B (or the failure), 4 COMMIT. Without a transaction each UPDATE saves itself. */
export function advance(t: Tx): Tx {
  if (over(t)) return t;
  const step = t.step === 0 && !t.useTx ? 2 : t.step + 1;
  const base = { ...t, step, status: "running" as const };
  if (step === 1) return { ...base, note: "The transaction is open. Other sessions can't see its changes yet." };
  if (step === 2) {
    const pending = { ...t.pending, A: t.pending.A - AMOUNT };
    return { ...base, pending, saved: t.useTx ? t.saved : pending, note: t.useTx ? "₹2,000 left A, but only inside this transaction. The row is locked." : "₹2,000 left A, and that is already permanent." };
  }
  if (step === 3) {
    if (t.fail) return t.useTx
      ? { ...base, pending: t.saved, status: "rolled back", note: "The error aborted the transaction. A's debit was undone, so no money moved." }
      : { ...base, status: "corrupted", note: "The process died between the two updates. ₹2,000 has left A and never reached B." };
    const pending = { ...t.pending, B: t.pending.B + AMOUNT };
    return t.useTx ? { ...base, pending, note: "B is credited inside the transaction. Nothing is visible outside yet." } : { ...base, pending, saved: pending, status: "committed", note: "Both updates worked this time, but only by luck." };
  }
  return { ...base, saved: t.pending, status: "committed", note: "COMMIT made both changes permanent and visible at the same moment." };
}

export const ANOMALIES = ["Dirty read", "Non-repeatable read", "Phantom read", "Write skew"] as const;
/** What PostgreSQL itself allows, which is stricter than the SQL standard at the first three levels. */
export const LEVELS: { name: string; allows: boolean[]; note: string }[] = [
  { name: "Read committed", allows: [false, true, true, true], note: "PostgreSQL's default. Each statement sees data committed before it began, so two reads in one transaction can differ." },
  { name: "Repeatable read", allows: [false, false, false, true], note: "The whole transaction reads one snapshot. PostgreSQL also blocks phantoms here, but write skew is still possible." },
  { name: "Serializable", allows: [false, false, false, false], note: "The result matches some one-at-a-time order. Conflicts fail with an error, so the application must retry." },
];
