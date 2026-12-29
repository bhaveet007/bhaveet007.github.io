export type Row = { id: number; again: boolean };
export type Walk = { pages: Row[][]; repeats: number; missed: number[] };
/** Reads three pages, newest first, while rows are added at the top and removed from the first page between requests. */
export function walk(method: "offset" | "cursor", size: number, added: number, removed: number, pageCount = 3): Walk {
  let rows = Array.from({ length: 40 }, (_, i) => 40 - i), next = 41;
  const seen = new Set<number>(), gone = new Set<number>(), pages: Row[][] = [];
  for (let p = 0; p < pageCount; p++) {
    if (p) { const out = rows.slice(0, removed); out.forEach((id) => gone.add(id)); rows = rows.slice(removed); for (let i = 0; i < added; i++) rows.unshift(next++); }
    const last = pages.at(-1)?.at(-1)?.id ?? Infinity;
    const page = method === "offset" ? rows.slice(p * size, (p + 1) * size) : rows.filter((id) => id < last).slice(0, size);
    pages.push(page.map((id) => ({ id, again: seen.has(id) }))); page.forEach((id) => seen.add(id));
  }
  // Only rows that existed at the start and are still there can fairly be called missed.
  const lowest = Math.min(...seen), missed = rows.filter((id) => id <= 40 && id > lowest && !seen.has(id) && !gone.has(id));
  return { pages, repeats: pages.flat().filter((r) => r.again).length, missed };
}
