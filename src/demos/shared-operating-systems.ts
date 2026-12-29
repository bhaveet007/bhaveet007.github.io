export const POLICIES = ["fifo", "lru", "clock", "best"] as const;
export type Policy = (typeof POLICIES)[number];
export type Access = { page: number; result: "tlb" | "memory" | "fault"; evicted: number | null; frames: (number | null)[]; tlb: number[]; slot: number };
export function run(refs: number[], frameCount: number, tlbSize: number, policy: Policy): Access[] {
  const frames: (number | null)[] = Array(frameCount).fill(null), loaded = Array(frameCount).fill(-1), used = Array(frameCount).fill(-1), marked: boolean[] = Array(frameCount).fill(false);
  let tlb: number[] = [], hand = 0;
  return refs.map((page, now) => {
    let slot = frames.indexOf(page), evicted: number | null = null;
    const result: Access["result"] = tlb.includes(page) ? "tlb" : slot >= 0 ? "memory" : "fault";
    if (slot < 0) {
      slot = frames.indexOf(null);
      if (slot < 0) {
        const least = (score: (i: number) => number) => frames.reduce<number>((a, _, i) => (score(i) < score(a) ? i : a), 0);
        if (policy === "fifo") slot = least((i) => loaded[i]);
        else if (policy === "lru") slot = least((i) => used[i]);
        else if (policy === "best") slot = least((i) => { const next = refs.indexOf(frames[i]!, now + 1); return next < 0 ? -Infinity : -next; });
        // Clock gives a recently used page a second chance: clear its mark and move on.
        else { while (marked[hand]) { marked[hand] = false; hand = (hand + 1) % frameCount; } slot = hand; hand = (hand + 1) % frameCount; }
        evicted = frames[slot];
        // A stale translation would point at another page's memory, so it must go at the same time.
        tlb = tlb.filter((p) => p !== evicted);
      }
      frames[slot] = page; loaded[slot] = now;
    }
    used[slot] = now; marked[slot] = true;
    tlb = [page, ...tlb.filter((p) => p !== page)].slice(0, tlbSize);
    return { page, result, evicted, frames: [...frames], tlb, slot };
  });
}
export const count = (log: Access[], result: Access["result"]) => log.filter((a) => a.result === result).length;
export const PATTERNS = {
  mixed: { name: "Busy pages and a scan", refs: [1, 2, 1, 3, 1, 2, 4, 1, 5, 2, 1, 6, 7, 1, 2, 8, 1, 2, 3, 1] },
  loop: { name: "Loop over five pages", refs: [1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 1, 2, 3, 4, 5] },
  belady: { name: "Belady's sequence", refs: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5] },
};
