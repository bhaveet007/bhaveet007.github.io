export type Window = { l: number; r: number; counts: [string, number][]; best: [number, number]; move: "grow" | "shrink" };
/** Longest stretch with at most k different characters. r is the last index included. Both edges only move right. */
export function windows(chars: string[], k: number): Window[] {
  const counts = new Map<string, number>(), steps: Window[] = [];
  let l = 0, best: [number, number] = [0, 0];
  const save = (r: number, move: Window["move"]) => steps.push({ l, r, counts: [...counts], best, move });
  chars.forEach((c, r) => {
    counts.set(c, (counts.get(c) ?? 0) + 1);
    if (counts.size <= k && r + 1 - l > best[1] - best[0]) best = [l, r + 1];
    save(r, "grow");
    while (counts.size > k) {
      const out = chars[l++], left = counts.get(out)! - 1;
      if (left) counts.set(out, left); else counts.delete(out);
      save(r, "shrink");
    }
  });
  return steps;
}
