export const TARGET = 0.999, MINUTES = 720, START = 60;
const BUDGET = 1 - TARGET, NORMAL = 0.0001, MONTH = 30 * 24 * 60;

/** Share of failed requests in each minute: steady background noise plus one incident. */
export const samples = (errorPercent: number, minutes: number): number[] =>
  Array.from({ length: MINUTES }, (_, t) => (t >= START && t < START + minutes ? errorPercent / 100 : NORMAL));

/** Burn rate over a trailing window. 1 means the month's budget would last exactly the month. */
export function burn(errors: number[], window: number): number[] {
  let sum = NORMAL * window;
  return errors.map((e, t) => { sum += e - (t >= window ? errors[t - window] : NORMAL); return sum / window / BUDGET; });
}

export type Span = { from: number; to: number };
/** Stretches of time in which the alert is on. */
export function spans(on: boolean[]): Span[] {
  const out: Span[] = [];
  on.forEach((v, t) => { if (v && !on[t - 1]) out.push({ from: t, to: t + 1 }); else if (v) out[out.length - 1].to = t + 1; });
  return out;
}

export const FAST = 14.4, SLOW = 6;
export function evaluate(errorPercent: number, minutes: number) {
  const errors = samples(errorPercent, minutes), [m5, m30, h1, h6] = [5, 30, 60, 360].map((w) => burn(errors, w));
  return {
    m5, h1,
    budget: errors.reduce((a, b) => a + b, 0) / (BUDGET * MONTH),
    rules: [
      { id: "short", name: "5 minutes only", rule: `burn above ${FAST}`, on: spans(m5.map((v) => v > FAST)) },
      { id: "long", name: "1 hour only", rule: `burn above ${FAST}`, on: spans(h1.map((v) => v > FAST)) },
      { id: "fast", name: "1 hour and 5 minutes", rule: `both above ${FAST}`, on: spans(h1.map((v, t) => v > FAST && m5[t] > FAST)) },
      { id: "slow", name: "6 hours and 30 minutes", rule: `both above ${SLOW}`, on: spans(h6.map((v, t) => v > SLOW && m30[t] > SLOW)) },
    ],
  };
}
