export const DAYS = 14;
/** `from` to `to` is when the value was true (to is exclusive); `known` is the day it was written down. */
export type Fact = { value: number; from: number; to: number; known: number; why: string };

export const OPENING: Fact[] = [
  { value: 40, from: 1, to: DAYS + 1, known: 1, why: "Limit set when the account opened" },
  { value: 60, from: 8, to: DAYS + 1, known: 8, why: "Limit raised after a review" },
  { value: 50, from: 4, to: 8, known: 11, why: "Correction: a signed change from day 4 was filed late" },
];

/** What did we believe on day `known` about day `about`? The newest matching record written by then wins. */
export function asOf(facts: Fact[], about: number, known: number): Fact | undefined {
  return facts.reduce<Fact | undefined>((best, f) => (f.known <= known && f.from <= about && about < f.to && (!best || f.known >= best.known) ? f : best), undefined);
}

/** Records are only ever added, and never dated before the last one written. */
export function record(facts: Fact[], f: Fact): Fact[] {
  if (f.from >= f.to || f.known < facts[facts.length - 1].known) return facts;
  return [...facts, f];
}
