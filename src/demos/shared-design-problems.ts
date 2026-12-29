export type Policy = "naive" | "wait" | "logical";
export type Action = { kind: "issue"; count: number } | { kind: "tick" } | { kind: "back" };
/** Milliseconds since a chosen epoch. Fixed, so the page renders the same everywhere. */
export const EPOCH_MS = 41_000_000_000, STEP_BACK = 3, SEQ_MAX = 4095;
export type Id = { id: string; ms: number; seq: number; repeat: boolean };
export type Run = { clock: number; ids: Id[]; issued: number; repeats: number; refused: number; log: string[] };

/** 41 bits of time, 10 of machine, 12 of sequence. BigInt, because the result passes 2^53. */
export const pack = (ms: number, machine: number, seq: number) => ((BigInt(ms) << BigInt(22)) | (BigInt(machine) << BigInt(12)) | BigInt(seq)).toString();

export function replay(actions: Action[], policy: Policy, machine: number): Run {
  let clock = EPOCH_MS, last = -1, seq = -1, repeats = 0, issued = 0, refused = 0;
  const seen = new Set<string>(), ids: Id[] = [], log: string[] = [];
  for (const a of actions) {
    if (a.kind === "tick") { clock++; log.push("Clock moved on 1 ms"); continue; }
    if (a.kind === "back") { clock -= STEP_BACK; log.push(`Clock stepped back ${STEP_BACK} ms`); continue; }
    if (policy === "wait" && clock < last) { refused += a.count; log.push(`Refused ${a.count}: clock is ${last - clock} ms behind the last ID`); continue; }
    let clashes = 0;
    for (let n = 0; n < a.count; n++) {
      let ms = policy === "logical" ? Math.max(clock, last) : clock;
      seq = ms === last ? seq + 1 : 0;
      if (seq > SEQ_MAX) {
        // The sequence is used up, so wait for the next millisecond. The logical policy borrows it instead.
        ms++; seq = 0;
        if (policy !== "logical") clock = ms;
      }
      last = ms;
      const id = pack(ms, machine, seq), repeat = seen.has(id);
      seen.add(id); issued++;
      if (repeat) { repeats++; clashes++; }
      ids.push({ id, ms, seq, repeat });
      if (ids.length > 6) ids.shift();
    }
    log.push(`Issued ${a.count}${clashes ? `, ${clashes} of them repeats` : ""}`);
  }
  return { clock, ids: ids.reverse(), issued, repeats, refused, log: log.reverse() };
}
