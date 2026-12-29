/** One client operation as the client saw it. `end` is null when no answer ever came, so the write may or may not have happened. */
export type Op = { id: number; client: string; kind: "put" | "get"; key: string; value: string | null; start: number; end: number | null };
/** Stands for a value we no longer know, because older history was dropped. The first read settles it. */
const UNKNOWN = Symbol("unknown");
type Value = string | null | typeof UNKNOWN;

/**
 * Searches for one order of the operations that explains every answer and respects real time (Wing and Gong, with memoised states).
 * A register's keys are independent, so each key is searched alone.
 */
export function keyIsLinearizable(all: Op[], known = true): boolean {
  const ops = all.filter((o) => o.kind === "put" || o.end !== null).sort((a, b) => a.start - b.start || a.id - b.id);
  const seen = new Set<string>(), done = new Set<number>();
  const search = (value: Value): boolean => {
    let first = 0; while (done.has(first)) first++;
    const state = `${first}|${[...done].filter((i) => i > first).sort((a, b) => a - b)}|${String(value)}|${value === null}`;
    if (seen.has(state)) return false;
    seen.add(state);
    // Anything may go next unless some unplaced operation had already finished before it began.
    let deadline = Infinity, left = 0;
    for (let i = first; i < ops.length; i++) if (!done.has(i) && ops[i].end !== null) { left++; deadline = Math.min(deadline, ops[i].end!); }
    if (!left) return true;
    for (let i = first; i < ops.length && ops[i].start <= deadline; i++) {
      const o = ops[i];
      if (done.has(i) || (o.kind === "get" && value !== UNKNOWN && value !== o.value)) continue;
      done.add(i);
      if (search(o.value)) return true;
      done.delete(i);
    }
    return false;
  };
  return search(known ? null : UNKNOWN);
}

export type Verdict = { ok: true; checked: number } | { ok: false; checked: number; culprit: Op; reason: string };
const upTo = (ops: Op[], t: number) => ops.filter((o) => o.start <= t).map((o) => (o.end !== null && o.end > t ? { ...o, end: null } : o));

/** Checks a whole history. On failure, finds the first answer that could not be explained. */
export function check(ops: Op[], known = true): Verdict {
  const checked = ops.filter((o) => o.end !== null).length;
  let worst: Op | null = null;
  for (const key of new Set(ops.map((o) => o.key))) {
    const mine = ops.filter((o) => o.key === key);
    if (keyIsLinearizable(mine, known)) continue;
    // Once a history is broken, adding to it never repairs it, so the first bad answer can be found by halving.
    const ends = mine.filter((o) => o.end !== null).sort((a, b) => a.end! - b.end!);
    let lo = 0, hi = ends.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (keyIsLinearizable(upTo(mine, ends[mid].end!), known)) lo = mid + 1; else hi = mid; }
    if (!worst || ends[lo].end! < worst.end!) worst = ends[lo];
  }
  if (!worst) return { ok: true, checked };
  const w = worst, newer = ops.filter((o) => o.key === w.key && o.kind === "put" && o.end !== null && o.end < w.start && o.value !== w.value).sort((a, b) => b.end! - a.end!)[0];
  const got = w.value === null ? "nothing" : w.value;
  return { ok: false, checked, culprit: w, reason: w.kind === "get" && newer ? `Client ${w.client} read ${w.key} and got ${got}, but client ${newer.client} had already been told that ${w.key} = ${newer.value} was saved.` : `No single order of events explains the answer client ${w.client} got for ${w.key}.` };
}
