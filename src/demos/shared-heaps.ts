export type Before<T> = (a: T, b: T) => boolean;
/** Both functions change the array they are given. Children of i sit at 2i + 1 and 2i + 2. */
export function push<T>(h: T[], x: T, before: Before<T>) { let i = h.push(x) - 1; while (i > 0) { const up = (i - 1) >> 1; if (!before(h[i], h[up])) break; [h[i], h[up]] = [h[up], h[i]]; i = up; } }
export function pop<T>(h: T[], before: Before<T>): T | undefined {
  const top = h[0], last = h.pop();
  if (!h.length) return top;
  h[0] = last!;
  for (let i = 0; ; ) { let k = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < h.length && before(h[c], h[k])) k = c; if (k === i) return top; [h[i], h[k]] = [h[k], h[i]]; i = k; }
}
export type Halves = { low: number[]; high: number[]; note: string };
export const bigger: Before<number> = (a, b) => a > b, smaller: Before<number> = (a, b) => a < b;
/** `low` is a max heap of the smaller half and `high` a min heap of the larger half. */
export function add({ low: l, high: h }: Halves, x: number): Halves {
  const low = [...l], high = [...h], toLow = !low.length || x <= low[0];
  if (toLow) push(low, x, bigger); else push(high, x, smaller);
  let note = `${x} went into the ${toLow ? "lower" : "upper"} half.`;
  if (low.length > high.length + 1) { const m = pop(low, bigger)!; push(high, m, smaller); note += ` The lower half was two ahead, so its largest, ${m}, moved up.`; }
  else if (high.length > low.length + 1) { const m = pop(high, smaller)!; push(low, m, bigger); note += ` The upper half was two ahead, so its smallest, ${m}, moved down.`; }
  else note += " The halves are still within one of each other, so nothing moved.";
  return { low, high, note };
}
export const median = ({ low, high }: Halves) => (!low.length && !high.length ? null : low.length > high.length ? low[0] : high.length > low.length ? high[0] : (low[0] + high[0]) / 2);
