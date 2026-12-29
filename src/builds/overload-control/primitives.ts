// The parts of overload control that stand on their own. Times are simulated milliseconds.

/** A uniform number in [0, 1) that depends only on its inputs. Two runs that ask about the same request get the same
 *  answer even if they handled different work in between, which is what makes a side-by-side comparison fair. */
export function draw(...parts: number[]): number {
  let h = 0x811c9dc5;
  for (const p of parts) { h = Math.imul(h ^ p, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Rounded to 1/1024 ms, because Math.log may differ in its last digit between browsers and Node and the runs must not. */
export const exponential = (mean: number, u: number) => Math.round(-mean * Math.log(1 - u) * 1024) / 1024;

/** Binary heap ordered by time, then by insertion, so equal times never depend on heap internals. */
export type Timed<T> = { t: number; n: number; e: T };
const before = <T>(a: Timed<T>, b: Timed<T>) => a.t < b.t || (a.t === b.t && a.n < b.n);
export function push<T>(h: Timed<T>[], x: Timed<T>) {
  let i = h.push(x) - 1;
  while (i > 0) { const p = (i - 1) >> 1; if (!before(x, h[p])) break; h[i] = h[p]; i = p; }
  h[i] = x;
}
export function pop<T>(h: Timed<T>[]): Timed<T> | undefined {
  const top = h[0], x = h.pop();
  if (!x || !h.length) return top;
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= h.length) break;
    if (c + 1 < h.length && before(h[c + 1], h[c])) c++;
    if (!before(h[c], x)) break;
    h[i] = h[c]; i = c;
  }
  h[i] = x;
  return top;
}

// ---- Token buckets -------------------------------------------------------------------------------------------------
export type Bucket = { tokens: number; cap: number; perSecond: number; at: number };
export const bucket = (perSecond: number, cap: number): Bucket => ({ tokens: cap, cap, perSecond, at: 0 });
/** Takes up to `want` whole tokens and returns how many it got. */
export function take(b: Bucket, now: number, want = 1): number {
  b.tokens = Math.min(b.cap, b.tokens + ((now - b.at) / 1000) * b.perSecond);
  b.at = now;
  const got = Math.min(want, Math.floor(b.tokens + 1e-9));
  b.tokens -= got;
  return got;
}

/** One limit shared by several gateway nodes. A node leases a few tokens at a time, so most requests need no trip to the
 *  shared store. Leased tokens have already left the central bucket, so the fleet can admit too few, never too many. */
export type Shared = { central: Bucket; leases: { tokens: number; until: number }[]; trips: number };
export const LEASE = 5, LEASE_MS = 500;
export const shared = (perSecond: number, burst: number, nodes: number): Shared => ({ central: bucket(perSecond, burst), leases: Array.from({ length: nodes }, () => ({ tokens: 0, until: 0 })), trips: 0 });
export function admit(s: Shared, node: number, now: number): boolean {
  const l = s.leases[node];
  if (now >= l.until) l.tokens = 0;
  if (l.tokens < 1) { s.trips++; l.tokens = take(s.central, now, LEASE); l.until = now + LEASE_MS; }
  if (l.tokens < 1) return false;
  l.tokens--;
  return true;
}

/** Retries are paid for by first attempts: each one deposits `ratio` of a token. */
export type Budget = { tokens: number; cap: number; ratio: number };
export const budget = (ratio = 0.1, cap = 20): Budget => ({ tokens: cap, cap, ratio });
export const deposit = (b: Budget) => { b.tokens = Math.min(b.cap, b.tokens + b.ratio); };
export const spend = (b: Budget) => { if (b.tokens < 1) return false; b.tokens--; return true; };

// ---- Circuit breaker -----------------------------------------------------------------------------------------------
export type Breaker = { state: "closed" | "open" | "half-open"; calls: { t: number; ok: boolean }[]; openedAt: number; epoch: number; probes: number; passed: number };
export const BREAKER = { windowMs: 2000, minCalls: 10, failShare: 0.5, openMs: 2000, probes: 3 };
export const breaker = (): Breaker => ({ state: "closed", calls: [], openedAt: 0, epoch: 0, probes: 0, passed: 0 });
function move(b: Breaker, state: Breaker["state"], now: number) { b.state = state; b.epoch++; b.calls = []; b.probes = b.passed = 0; if (state === "open") b.openedAt = now; }
/** Returns the epoch to report back with, or null if the call must not be made. */
export function allow(b: Breaker, now: number): number | null {
  if (b.state === "open" && now - b.openedAt >= BREAKER.openMs) move(b, "half-open", now);
  if (b.state === "open") return null;
  if (b.state === "half-open") { if (b.probes >= BREAKER.probes) return null; b.probes++; }
  return b.epoch;
}
/** A result from an earlier epoch is ignored: a slow call begun before the trip says nothing about recovery. */
export function record(b: Breaker, epoch: number, now: number, ok: boolean) {
  if (epoch !== b.epoch) return;
  if (b.state === "half-open") { if (!ok) move(b, "open", now); else if (++b.passed >= BREAKER.probes) move(b, "closed", now); return; }
  b.calls.push({ t: now, ok });
  while (b.calls[0].t < now - BREAKER.windowMs) b.calls.shift();
  if (b.calls.length >= BREAKER.minCalls && b.calls.filter((c) => !c.ok).length / b.calls.length >= BREAKER.failShare) move(b, "open", now);
}

// ---- Service level objective ---------------------------------------------------------------------------------------
export const SLO = { target: 0.99, withinMs: 1000 };
/** A 30 day objective squeezed into an hour, so the usual 1 hour and 5 minute windows become 5 and 0.5 seconds. */
export const ALERTS = [{ name: "Page", long: 10, short: 1, rate: 14.4 }, { name: "Ticket", long: 60, short: 5, rate: 6 }] as const;
export type Tally = { good: number; bad: number };
/** How many times faster than allowed the budget is being spent over the last `n` samples. 1 means exactly on budget. */
export function burn(samples: Tally[], n: number): number {
  let good = 0, bad = 0;
  for (let i = Math.max(0, samples.length - n); i < samples.length; i++) { good += samples[i].good; bad += samples[i].bad; }
  return good + bad ? bad / (good + bad) / (1 - SLO.target) : 0;
}
/** The long window shows it matters, the short one shows it is still happening. */
export const firing = (samples: Tally[], a: { long: number; short: number; rate: number }) => burn(samples, a.long) >= a.rate && burn(samples, a.short) >= a.rate;
export const percentile = (xs: number[], p: number) => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
