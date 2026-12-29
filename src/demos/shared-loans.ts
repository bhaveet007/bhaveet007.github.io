// All amounts are whole paise and rates are basis points, so sums stay exact.
export type Row = { month: number; opening: number; payment: number; interest: number; principal: number; prepaid: number; closing: number };
export type Prepay = { month: number; amount: number; mode: "shorter" | "lower" };

/** One month's interest, rounded half up to a paisa using integers only. */
export const interest = (balance: number, bps: number) => Math.floor((balance * bps + 60_000) / 120_000);

/** The power is the one floating point step. Its result is rounded up to a whole rupee and never carried forward unrounded. */
export function emi(principal: number, bps: number, months: number): number {
  const r = bps / 120_000, g = (1 + r) ** months;
  return Math.ceil((r ? (principal * r * g) / (g - 1) : principal / months) / 100 - 1e-9) * 100;
}

export function schedule(principal: number, bps: number, months: number, prepay?: Prepay): Row[] {
  const rows: Row[] = [];
  let balance = principal, due = emi(principal, bps, months);
  for (let month = 1; month <= months && balance > 0; month++) {
    const i = interest(balance, bps), opening = balance;
    // The last instalment takes whatever is left, so rounding never leaves a few paise open.
    const payment = month === months || opening + i <= due ? opening + i : due;
    const part = payment - i, prepaid = prepay?.month === month ? Math.min(prepay.amount, opening - part) : 0;
    balance = opening - part - prepaid;
    rows.push({ month, opening, payment, interest: i, principal: part, prepaid, closing: balance });
    if (prepaid && prepay?.mode === "lower" && balance > 0) due = emi(balance, bps, months - month);
  }
  return rows;
}

export const totalInterest = (rows: Row[]) => rows.reduce((a, r) => a + r.interest, 0);

/** Flat interest is charged on the full principal for the whole term. */
export function flat(principal: number, bps: number, months: number) {
  const charged = interest(principal, bps) * months, payment = Math.round((principal + charged) / months);
  // Find the reducing rate whose instalment matches, since there is no closed formula for it.
  let lo = 0, hi = 5;
  for (let k = 0; k < 60; k++) {
    const r = (lo + hi) / 24, value = r ? (payment * (1 - (1 + r) ** -months)) / r : payment * months;
    if (value > principal) lo = (lo + hi) / 2; else hi = (lo + hi) / 2;
  }
  return { charged, payment, equivalent: lo * 100 };
}
