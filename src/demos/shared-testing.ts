/** A small property-based tester. Every input is a list of whole numbers, which keeps generating and shrinking simple. */
export type Case = { name: string; rule: string; bug: string; make: (r: () => number) => number[]; valid: (x: number[]) => boolean; run: (x: number[], fixed: boolean) => string; holds: (x: number[], fixed: boolean) => boolean; show: (x: number[]) => string };
export function random(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

const sort = (x: number[], fixed: boolean) => (fixed ? [...x].sort((a, b) => a - b) : [...x].sort());
const split = ([total, people]: number[], fixed: boolean) => { const each = Math.floor(total / people), extra = fixed ? total % people : 0; return Array.from({ length: people }, (_, i) => each + (i < extra ? 1 : 0)); };
const text = (x: number[]) => x.map((n) => (n ? "b" : "a")).join("");
const encode = (s: string) => s.replace(/(.)\1*/g, (run, c: string) => run.length + c);
const decode = (s: string, fixed: boolean) => [...s.matchAll(fixed ? /(\d+)([a-z])/g : /(\d)([a-z])/g)].map(([, n, c]) => c.repeat(+n)).join("");

export const CASES: Record<"sort" | "split" | "runs", Case> = {
  sort: {
    name: "Sort numbers", rule: "each item is no larger than the next", bug: "sort() with no comparator compares numbers as text",
    make: (r) => Array.from({ length: int(r, 0, 8) }, () => int(r, 0, 200)), valid: () => true,
    run: (x, f) => `[${sort(x, f).join(", ")}]`, holds: (x, f) => sort(x, f).every((n, i, s) => i === 0 || s[i - 1] <= n), show: (x) => `[${x.join(", ")}]`,
  },
  split: {
    name: "Split a bill", rule: "the shares add up to the total", bug: "rounding down loses the leftover paise",
    make: (r) => [int(r, 0, 100000), int(r, 1, 9)], valid: (x) => x.length === 2 && x[1] >= 1,
    run: (x, f) => split(x, f).join(" + "), holds: (x, f) => split(x, f).reduce((a, b) => a + b, 0) === x[0], show: ([t, p]) => `${t} paise, ${p} ${p === 1 ? "person" : "people"}`,
  },
  runs: {
    name: "Compress repeats", rule: "decoding the encoded text gives the text back", bug: "the decoder reads only one digit of a count",
    make: (r) => { const out: number[] = []; for (let k = int(r, 0, 5), c = int(r, 0, 1); k > 0; k--, c = 1 - c) out.push(...Array<number>(int(r, 1, 11)).fill(c)); return out; }, valid: (x) => x.every((n) => n <= 1),
    run: (x, f) => `${encode(text(x)) || "empty"} decodes to ${decode(encode(text(x)), f) || "empty"}`, holds: (x, f) => decode(encode(text(x)), f) === text(x), show: (x) => `"${text(x)}"`,
  },
};
/** Simpler versions of a failing input: drop big pieces first, then single items, then make numbers smaller. */
export function* simpler(x: number[]) {
  for (let size = Math.floor(x.length / 2); size >= 1; size = Math.floor(size / 2)) for (let i = 0; i < x.length; i += size) yield [...x.slice(0, i), ...x.slice(i + size)];
  for (let i = 0; i < x.length; i++) for (const n of new Set([0, Math.floor(x[i] / 2), x[i] - 1])) if (n >= 0 && n < x[i]) yield x.with(i, n);
}
export function check(c: Case, seed: number, fixed: boolean, limit = 200) {
  const r = random(seed);
  for (let tried = 1; tried <= limit; tried++) {
    const input = c.make(r);
    if (c.holds(input, fixed)) continue;
    const trail = [input]; let attempts = 0;
    for (let found = true; found;) { found = false; for (const s of simpler(trail[trail.length - 1])) { attempts++; if (c.valid(s) && !c.holds(s, fixed)) { trail.push(s); found = true; break; } } }
    return { passed: false as const, tried, trail, attempts };
  }
  return { passed: true as const, tried: limit, trail: [] as number[][], attempts: 0 };
}
