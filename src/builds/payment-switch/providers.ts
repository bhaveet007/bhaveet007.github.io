import { hmac } from "../ledger/sha256.ts";

/** A repeatable number in [0, 1) for a named decision. Two switches given the same payments therefore meet the same luck. */
export function roll(seed: number, ...name: (string | number)[]): number {
  let h = 2166136261 ^ seed;
  for (const c of name.join("/")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

export type Settings = { latency: number; failing: number; losing: number; outage: boolean };
/** A charge the provider really made. This is the truth, which the switch can only learn about through messages. */
export type Charge = { key: string; payment: string; amount: number; at: number; refund: { key: string; at: number } | null };
export type Breaker = { state: "closed" | "open" | "half-open"; until: number; failures: number };
export type Provider = Settings & { id: string; name: string; secret: string; charges: Charge[]; health: number; breaker: Breaker };

/** After this long a provider refuses to start a charge it was sent. Only then does "no such charge" mean it never will exist. */
export const FINAL_AFTER = 8000;

export const provider = (id: string, name: string, s: Partial<Settings> = {}): Provider => ({ id, name, latency: 600, failing: 5, losing: 5, outage: false, ...s, secret: `demo-secret-${id}`, charges: [], health: 1, breaker: { state: "closed", until: 0, failures: 0 } });

export type Fate = "charged" | "declined" | "busy" | "request lost" | "reply lost";
/** What this provider will do with this attempt. The visitor's sliders are percentages. */
export function fateOf(seed: number, p: Provider, payment: string, attempt: number): Fate {
  if (roll(seed, "declined", payment) < 0.06) return "declined";
  if (roll(seed, "busy", payment, attempt, p.id) * 100 < p.failing) return "busy";
  if (roll(seed, "lost", payment, attempt, p.id) * 100 < p.losing) return roll(seed, "where", payment, attempt, p.id) < 0.65 ? "reply lost" : "request lost";
  return "charged";
}
/** Provider-side idempotency: the same key never makes a second charge. */
export function charge(p: Provider, key: string, payment: string, amount: number, at: number): Charge {
  const known = p.charges.find((c) => c.key === key);
  if (known) return known;
  const made: Charge = { key, payment, amount, at, refund: null };
  p.charges.push(made);
  return made;
}
export function refundCharge(p: Provider, chargeKey: string, key: string, at: number): boolean {
  const c = p.charges.find((x) => x.key === chargeKey);
  if (!c) return false;
  c.refund ??= { key, at };
  return c.refund.key === key;
}

export type Webhook = { id: string; provider: string; type: "charge.pending" | "charge.succeeded"; key: string; amount: number; at: number; signature: string };
const signed = (w: Omit<Webhook, "signature">) => [w.at, w.id, w.type, w.key, w.amount].join(".");
export const sign = (secret: string, w: Omit<Webhook, "signature">): Webhook => ({ ...w, signature: hmac(secret, signed(w)) });
export const TOLERANCE = 300_000;
/** The time is part of what is signed, so an old message cannot be captured and sent again much later. */
export function genuine(secret: string, w: Webhook, now: number): boolean {
  const expected = hmac(secret, signed(w));
  let differs = expected.length ^ w.signature.length;
  for (let i = 0; i < expected.length; i++) differs |= expected.charCodeAt(i) ^ w.signature.charCodeAt(i);
  return differs === 0 && Math.abs(now - w.at) <= TOLERANCE;
}
