import { learnFromFile, type Switch } from "./engine.ts";
import { refundCharge, roll, type Provider } from "./providers.ts";

export type Row = { provider: string; type: "charge" | "refund"; key: string; amount: number };
export type Verdict = "matched" | "settled by file" | "next file" | "amount differs" | "repeated row" | "missing from file" | "charged twice" | "charged but marked failed" | "not in our books";
export type Finding = Row & { verdict: Verdict; payment: string | null; ours: number | null };
export type Report = { cutoff: number; findings: Finding[]; /** Money the providers took by the cut-off that no finding explains. */ unexplained: number };
/** Verdicts that need nobody's attention. */
export const FINE: Verdict[] = ["matched", "settled by file", "next file"];

/** Each provider's list of what it did up to the cut-off. */
export const fileOf = (p: Provider, cutoff: number): Row[] => [
  ...p.charges.filter((c) => c.at <= cutoff).map((c): Row => ({ provider: p.id, type: "charge", key: c.key, amount: c.amount })),
  ...p.charges.flatMap((c): Row[] => (c.refund && c.refund.at <= cutoff ? [{ provider: p.id, type: "refund", key: c.key, amount: c.amount }] : [])),
];
/** Spoils a file in the three usual ways: a row missing, an amount wrong, a row listed twice. */
export function spoil(rows: Row[], seed: number): Row[] {
  if (rows.length < 3) return rows;
  const first = Math.floor(roll(seed, "spoil", rows.length) * rows.length), at = (n: number) => (first + n) % rows.length;
  return rows.flatMap((r, i) => (i === at(0) ? [] : i === at(1) ? [{ ...r, amount: r.amount + 900 }] : i === at(2) ? [r, r] : [r]));
}

export function reconcile(from: Switch, spoiled = false): { state: Switch; report: Report } {
  const s = structuredClone(from), cutoff = s.now - 1000, findings: Finding[] = [], listed = new Set<string>();
  const id = (r: Pick<Row, "type" | "key">) => `${r.type} ${r.key}`;
  const rows = s.providers.flatMap((p) => { const file = fileOf(p, cutoff); return spoiled ? spoil(file, s.seed) : file; });
  for (const r of rows) {
    const p = s.payments.find((x) => x.attempts.some((a) => a.key === r.key)), a = p?.attempts.find((x) => x.key === r.key);
    const add = (verdict: Verdict) => findings.push({ ...r, verdict, payment: p?.id ?? null, ours: p?.amount ?? null });
    if (listed.has(id(r))) { add("repeated row"); continue; }
    listed.add(id(r));
    if (!p || !a) add("not in our books");
    else if (r.amount !== p.amount) add("amount differs");
    else if (r.type === "refund") add("matched");
    else if (a.state === "succeeded") add("matched");
    else if (a.state === "failed") add(p.attempts.some((x) => x.state === "succeeded") ? "charged twice" : "charged but marked failed");
    else { learnFromFile(s, p, a); add("settled by file"); }
  }
  for (const p of s.payments) for (const a of p.attempts) {
    if (a.state !== "succeeded") continue;
    const base = { provider: a.provider, key: a.key, amount: 0, payment: p.id, ours: p.amount }, x = s.providers.find((q) => q.id === a.provider)!;
    // Our clock and the provider's file close at different moments, so a very recent payment is not an error.
    const verdict = (at: number): Verdict => (at > cutoff ? "next file" : "missing from file"), c = x.charges.find((q) => q.key === a.key);
    if (!listed.has(`charge ${a.key}`)) findings.push({ ...base, type: "charge", verdict: verdict(c?.at ?? a.sentAt) });
    if (p.state === "refunded" && !listed.has(`refund ${a.key}`)) findings.push({ ...base, type: "refund", verdict: verdict(c?.refund?.at ?? a.sentAt) });
  }
  const explained = new Set(findings.map(id));
  const unexplained = s.providers.flatMap((p) => p.charges).filter((c) => c.at <= cutoff && !explained.has(`charge ${c.key}`)).reduce((sum, c) => sum + c.amount, 0);
  return { state: s, report: { cutoff, findings, unexplained } };
}

/** Returns the extra money found by reconciliation. Safe to run again, because the refund key comes from the charge. */
export function refundExtras(from: Switch, report: Report): { state: Switch; returned: number } {
  const s = structuredClone(from); let returned = 0;
  for (const f of report.findings) {
    if (f.verdict !== "charged twice" && f.verdict !== "charged but marked failed") continue;
    const p = s.providers.find((x) => x.id === f.provider)!, fresh = !p.charges.find((c) => c.key === f.key)?.refund;
    if (refundCharge(p, f.key, `extra-${f.key}`, s.now) && fresh) returned += f.amount;
  }
  return { state: s, returned };
}
