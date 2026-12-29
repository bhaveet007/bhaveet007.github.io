import { batchTotals } from "./batch.ts";
import { offsetOf, type State } from "./engine.ts";
import { PARTS } from "./traffic.ts";

export type Dot = { id: number; key: string; amount: number; time: number; at: number; look: "counted" | "corrected" | "late" | "waiting" | "repeat" };
/** Every payment that reached a log since `from`, and what became of it. */
export function dots(s: State, from: number): Dot[] {
  const out: Dot[] = [];
  for (let p = 0; p < PARTS; p++) {
    const read = offsetOf(s, p), met = new Set<number>();
    s.logs[p].forEach(({ ev, at }, i) => {
      const repeat = met.has(ev.id); met.add(ev.id);
      if (at < from) return;
      const look = i >= read ? "waiting" : repeat ? "repeat" : s.seen.fate[ev.id] ?? "waiting";
      out.push({ id: ev.id, key: ev.key, amount: ev.amount, time: ev.time, at, look });
    });
  }
  return out;
}

export type Compared = { id: string; label: string; end: number; truth: number; got: number; late: number; twice: number; missing: number };
/** Sets the published rows beside the batch answer, one line per window, and explains any gap. */
export function compare(s: State) {
  const session = s.config.windows.kind === "session", published = Object.values(s.store.rows), late = Object.values(s.store.late).filter((l) => l.stage === "count");
  const lines = new Map<string, Compared>(), flags = { right: 0, wrong: 0, missed: 0 };
  for (const t of batchTotals(s.traffic.all, s.config.windows)) {
    if (t.end > s.store.mark) continue;
    // A published session can be a part of the true one while late events are still on their way.
    const got = published.filter((r) => r.key === t.key && (session ? r.start >= t.start && r.end <= t.end : r.start === t.start)).reduce((n, r) => n + r.sum, 0);
    const aside = late.filter((l) => l.ev.key === t.key && (session ? l.ev.time >= t.start && l.ev.time < t.end : l.missed.some(([start]) => start === t.start))).reduce((n, l) => n + l.ev.amount, 0);
    const id = session ? `${t.key}|${t.start}` : `${t.start}`, was = lines.get(id), gap = got + aside - t.sum;
    lines.set(id, { id, label: session ? `${t.key} ${t.start.toFixed(0)}-${t.end.toFixed(0)} s` : `${t.start}-${t.end} s`, end: t.end, truth: (was?.truth ?? 0) + t.sum, got: (was?.got ?? 0) + got, late: (was?.late ?? 0) + aside, twice: (was?.twice ?? 0) + Math.max(0, gap), missing: (was?.missing ?? 0) + Math.max(0, -gap) });
    if (t.sum > LIMIT && got > LIMIT) flags.right++; else if (got > LIMIT) flags.wrong++; else if (t.sum > LIMIT) flags.missed++;
  }
  return { lines: [...lines.values()].sort((a, b) => b.end - a.end), flags };
}
/** The fraud rule: a card that spends more than this in one window is flagged. */
export const LIMIT = 20_000;
