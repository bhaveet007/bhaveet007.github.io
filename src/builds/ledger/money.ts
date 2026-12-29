/** Amounts are always whole minor units: paise, cents, yen. Nothing here ever holds a fractional amount. */
export type Currency = "INR" | "USD" | "JPY";
/** How many decimal places each currency has. Yen has none, so it cannot be treated like rupees. */
export const DECIMALS: Record<Currency, number> = { INR: 2, USD: 2, JPY: 0 };
const SIGN: Record<Currency, string> = { INR: "₹", USD: "$", JPY: "¥" };

export function format(minor: number, currency: Currency): string {
  const places = DECIMALS[currency], digits = String(Math.abs(minor)).padStart(places + 1, "0");
  const whole = digits.slice(0, digits.length - places), rest = digits.slice(digits.length - places);
  return `${minor < 0 ? "-" : ""}${SIGN[currency]}${whole.replace(/\B(?=(\d{3})+$)/g, ",")}${places ? `.${rest}` : ""}`;
}
/** Reads "12.50" without going through a binary fraction. Returns null for anything that is not an exact amount. */
export function parse(text: string, currency: Currency): number | null {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(text.trim()), places = DECIMALS[currency];
  if (!m || (m[2] ?? "").length > places) return null;
  const minor = Number(m[1] + (m[2] ?? "").padEnd(places, "0"));
  return Number.isSafeInteger(minor) ? minor : null;
}

/** `price` is how much of `from` buys one unit of `to`, as decimal text so it stays exact. */
export type Rate = { from: Currency; to: Currency; price: string; source: string; at: number };
export type Conversion = { received: number; cost: number; residue: number };
/**
 * Converts by rounding down, then works out what the received amount really cost.
 * The difference is the residue. It is returned so the caller must book it rather than lose it.
 */
export function convert(amount: number, rate: Rate): Conversion {
  const [whole, fraction = ""] = rate.price.split(".");
  // One minor unit of `to` costs num/den minor units of `from`.
  const num = BigInt(whole + fraction) * 10n ** BigInt(DECIMALS[rate.from]);
  const den = 10n ** BigInt(fraction.length + DECIMALS[rate.to]);
  const received = (BigInt(amount) * den) / num;
  const cost = (received * num + den - 1n) / den;
  return { received: Number(received), cost: Number(cost), residue: Number(BigInt(amount) - cost) };
}
