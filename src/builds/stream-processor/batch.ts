import type { Event } from "./traffic.ts";
import type { Windows } from "./engine.ts";
export type Total = { key: string; start: number; end: number; sum: number; count: number };

/** The right answer, worked out the slow way: every event in hand, sorted, no clocks involved. */
export function batchTotals(events: Event[], w: Windows): Total[] {
  const out = new Map<string, Total>();
  const add = (key: string, start: number, end: number, amount: number) => {
    const id = `${key}|${start}|${end}`, t = out.get(id) ?? { key, start, end, sum: 0, count: 0 };
    out.set(id, { ...t, sum: t.sum + amount, count: t.count + 1 });
  };
  const pays = events.filter((e) => e.kind === "payment").sort((a, b) => a.time - b.time);
  if (w.kind !== "session") {
    const slide = w.kind === "sliding" ? w.slide : w.size;
    for (const e of pays) for (let start = Math.floor(e.time / slide) * slide; start > e.time - w.size; start -= slide) add(e.key, start, start + w.size, e.amount);
    return [...out.values()];
  }
  const sessions: Total[] = [];
  for (const key of new Set(pays.map((e) => e.key))) {
    let open: Total | null = null;
    for (const e of pays.filter((p) => p.key === key)) {
      if (!open || e.time >= open.end) sessions.push(open = { key, start: e.time, end: 0, sum: 0, count: 0 });
      open.end = e.time + w.size; open.sum += e.amount; open.count++;
    }
  }
  return sessions;
}

/** Payments made on a card within `within` seconds after it was reported lost. */
export const batchMatches = (events: Event[], within: number) => events.filter((r) => r.kind === "report").flatMap((r) =>
  events.filter((p) => p.kind === "payment" && p.key === r.key && p.time >= r.time && p.time <= r.time + within).map((p) => `${r.id}-${p.id}`));
