export type Plan = { users: number; actions: number; peak: number; kilobytes: number; writes: number; days: number; latency: number; slots: number; busy: number };
/** users in millions, writes and busy in per cent, latency in milliseconds, slots = requests one server handles at once. */
export function estimate(p: Plan) {
  const daily = p.users * 1e6 * p.actions, average = daily / 86400, peak = average * p.peak;
  const inFlight = peak * (p.latency / 1000), servers = Math.max(1, Math.ceil(inFlight / (p.slots * (p.busy / 100))));
  const bytesPerDay = daily * (p.writes / 100) * p.kilobytes * 1000;
  return { daily, average, peak, inFlight, servers, bytesPerDay, stored: bytesPerDay * p.days * 3, bitsOut: peak * (1 - p.writes / 100) * p.kilobytes * 1000 * 8 };
}
export function random(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Sends random arrivals to one server and measures how many are in progress, without using Little's law. */
export function simulate(rate: number, seconds: number, slots: number, arrivals = 6000, seed = 11) {
  const r = random(seed), gap = (mean: number) => -Math.log(1 - r()) * mean, events: [time: number, change: number][] = [];
  let t = 0; for (let i = 0; i < arrivals; i++) { t += gap(1 / rate); events.push([t, 1], [t + gap(seconds), -1]); }
  events.sort((a, b) => a[0] - b[0]);
  let now = 0, last = 0, area = 0, over = 0, most = 0;
  for (const [at, change] of events) { if (at > t) break; area += now * (at - last); if (now > slots) over += at - last; now += change; most = Math.max(most, now); last = at; }
  return { average: area / last, most, over: (over / last) * 100 };
}
const UNITS: [number, string][] = [[1e15, "P"], [1e12, "T"], [1e9, "G"], [1e6, "M"], [1e3, "k"]];
export function short(n: number, unit = "") { const [size, letter] = UNITS.find(([s]) => n >= s) ?? [1, ""]; const v = n / size; return `${v >= 100 || Number.isInteger(v) ? Math.round(v) : v.toFixed(1)}${letter || unit ? " " : ""}${letter}${unit}`; }
