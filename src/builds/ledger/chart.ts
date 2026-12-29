import { open, postLines, type Account, type Ledger } from "./engine.ts";
import { fxAccounts } from "./engine.ts";
import type { Currency } from "./money.ts";

const acc = (id: string, name: string, type: Account["type"], currency: Currency, mayOverdraw = false): Account => ({ id, name, type, currency, mayOverdraw });
/** Customer money is a liability: the business holds it, but owes it back. */
export const CHART: Account[] = [
  acc("bank-INR", "Bank float", "asset", "INR"), acc("asha", "Asha", "liability", "INR"), acc("ravi", "Ravi", "liability", "INR"), acc("zoya", "Zoya", "liability", "INR"),
  acc("shop", "Lantern Books", "liability", "INR"), acc("fees", "Fees earned", "income", "INR"),
  acc(fxAccounts("INR").position, "FX position", "asset", "INR", true), acc(fxAccounts("INR").rounding, "FX rounding", "income", "INR", true),
  acc("bank-USD", "Bank float", "asset", "USD"), acc("meera", "Meera", "liability", "USD"),
  acc(fxAccounts("USD").position, "FX position", "asset", "USD", true), acc(fxAccounts("USD").rounding, "FX rounding", "income", "USD", true),
];
const OPENING: [string, string, number][] = [["bank-INR", "asha", 500_000], ["bank-INR", "ravi", 320_000], ["bank-INR", "zoya", 180_000], ["bank-USD", "meera", 40_000]];
export function funded(): Ledger {
  return OPENING.reduce<Ledger>((s, [debit, credit, amount]) => {
    const r = postLines(s, { key: `deposit-${credit}`, lines: [{ account: debit, side: "debit", amount }, { account: credit, side: "credit", amount }], note: "Opening deposit" });
    if (!r.ok) throw new Error(r.why);
    return r.state;
  }, open(CHART));
}
