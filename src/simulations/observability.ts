export type Incident = "none" | "latency" | "connections" | "backlog" | "errors";
export type Sample = { t: number; rps: number; p95: number; errors: number; cpu: number; memory: number; lag: number; connections: number };
export type Ops = { samples: Sample[]; seed: number; breaches: number; alert: boolean; logs: { id: string; level: "info" | "warn" | "error"; text: string }[] };
export const POOL = 100, WINDOW = 40, SLO = { p95: 250, errors: 1 };
const BASE: Omit<Sample, "t"> = { rps: 1200, p95: 90, errors: 0.1, cpu: 38, memory: 52, lag: 40, connections: 34 };
const TARGET: Record<Incident, Partial<typeof BASE>> = {
  none: {}, latency: { p95: 620, connections: 71, rps: 1050 }, connections: { connections: POOL, p95: 900, errors: 6, rps: 760 },
  backlog: { lag: 9000, cpu: 74, memory: 68 }, errors: { errors: 14, rps: 1120, p95: 130 },
};
const LOG: Record<Incident, [Ops["logs"][0]["level"], string]> = {
  none: ["info", "POST /orders 201"], latency: ["warn", "POST /orders 201, slow span: portfolio.query"], connections: ["error", "timed out waiting for a database connection"],
  backlog: ["warn", "consumer ledger-1 is falling behind"], errors: ["error", "POST /orders 500, panic in pricing.Quote"],
};
export const healthy = (s: Sample) => s.p95 <= SLO.p95 && s.errors <= SLO.errors;
export function create(): Ops {
  let o: Ops = { samples: [{ t: 0, ...BASE }], seed: 42, breaches: 0, alert: false, logs: [] };
  for (let i = 1; i < WINDOW; i++) o = tick(o, "none");
  return o;
}
export function tick(o: Ops, incident: Incident): Ops {
  let seed = o.seed;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const prev = o.samples[o.samples.length - 1], goal = { ...BASE, ...TARGET[incident] };
  const s = { t: prev.t + 1 } as Sample;
  for (const k of Object.keys(BASE) as (keyof typeof BASE)[]) s[k] = Math.max(0, prev[k] + (goal[k] - prev[k]) * 0.35 + (rand() - 0.5) * BASE[k] * 0.08);
  s.connections = Math.min(POOL, s.connections);
  const breaches = healthy(s) ? 0 : o.breaches + 1;
  const id = Math.floor(rand() * 0xffffff).toString(16).padStart(6, "0"), [level, text] = LOG[incident];
  return { samples: [...o.samples, s].slice(-WINDOW), seed, breaches, alert: breaches >= 3, logs: [{ id, level, text }, ...o.logs].slice(0, 6) };
}
