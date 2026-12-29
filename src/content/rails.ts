import type { Rail } from "@/builds/types";
/** The five lines of the site. The number and name always go with the colour, so colour is never the only cue. */
export const rails: { id: Rail; no: number; name: string; about: string }[] = [
  { id: "money", no: 1, name: "Money", about: "Payments and ledgers" },
  { id: "data", no: 2, name: "Data", about: "Storage, databases and search" },
  { id: "dist", no: 3, name: "Distributed", about: "Consensus, scheduling and streaming" },
  { id: "traffic", no: 4, name: "Traffic", about: "APIs, reliability and networking" },
  { id: "ai", no: 5, name: "AI", about: "Models, retrieval and agents" },
];
export const railOf = (id: Rail) => rails.find((r) => r.id === id)!;
export const tint = (id: Rail) => `var(--color-${id})`;
/** Groups a list by line, in line order. Everything that lists stations uses this, so previous and next agree with the indexes. */
export const byRail = <T extends { rail: Rail }>(list: T[]) => rails.map((r) => ({ ...r, items: list.filter((x) => x.rail === r.id) })).filter((r) => r.items.length);
export const inOrder = <T extends { rail: Rail }>(list: T[]) => byRail(list).flatMap((r) => r.items);

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "topic";
/** One id per topic, in page order. A repeated name gets a number, so ids stay unique within an area. */
export function topicIds(names: string[]) {
  const used = new Set<string>();
  return names.map((n) => { let id = slug(n); for (let i = 2; used.has(id); i++) id = `${slug(n)}-${i}`; used.add(id); return id; });
}
