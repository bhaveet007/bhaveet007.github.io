import { deliver, newTraffic, PARTS, produce, REPORTS, type Entry, type Event, type Traffic } from "./traffic.ts";

export type Windows = { kind: "tumbling" | "sliding" | "session"; /** Length, or the quiet gap that ends a session. */ size: number; slide: number };
export type Config = {
  windows: Windows;
  /** How far out of order a partition may be before its watermark gives up waiting. */ disorder: number;
  /** How long a closed window still accepts corrections. */ lateness: number;
  /** Seconds of silence before a partition stops holding everyone back. 0 turns this off. */ idleAfter: number;
  /** Seconds after a report in which a payment on that card is suspicious. */ joinWithin: number;
  sink: "once" | "atLeastOnce";
  /** Spread a busy card over all counting tasks. */ split: boolean;
  /** Recent events per card, decayed, above which it counts as busy. */ hotAt: number;
  checkpointEvery: number; buffer: number;
  /** Extra seconds event ids are kept to recognise repeats. */ remember: number;
  /** When the traffic stops. */ until: number;
};
export const DEFAULTS: Config = { windows: { kind: "tumbling", size: 20, slide: 10 }, disorder: 5, lateness: 20, idleAfter: 6, joinWithin: 15, sink: "once", split: false, hotAt: 8, checkpointEvery: 8, buffer: 8, remember: 120, until: 240 };
/** A watermark that says "there is nothing more". */
export const END = 1e9;

export type Partial = { key: string; start: number; end: number; sum: number; count: number };
export type Output =
  | { type: "row"; sign: 1 | -1; row: Partial }
  | { type: "match"; id: string; key: string; time: number }
  | { type: "late"; stage: "count" | "join"; ev: Event; missed: [number, number][] };
type Element = { t: "event"; ev: Event } | { t: "partial"; row: Partial } | { t: "out"; out: Output } | { t: "mark"; time: number; idle: boolean } | { t: "barrier"; id: number };
type Open = Partial & { /** Rows already published for this window, to be taken back by the next version. */ shown: Partial[]; dirty: boolean };

type Source = { role: "source"; part: number; offset: number; high: number; quiet: number; idle: boolean; seen: Record<number, number>; heat: Record<string, number> };
type Count = { role: "count"; held: Partial[] };
type Join = { role: "join"; reports: Event[]; payments: Event[] };
type Totals = { role: "total"; open: Open[] };
type Sink = { role: "sink"; tx: Output[]; prepared: { id: number; outs: Output[]; mark: number }[] };
type Role = Source | Count | Join | Totals | Sink;
/** What a checkpoint saves for one task. Buffers are left out because barriers prove they hold nothing older. */
type Saved = { op: Role; mark: number; marks: Record<string, { time: number; idle: boolean }> };
export type Task = Saved & { id: string; inputs: string[]; outputs: string[]; blocked: string[]; outbox: { to: string; el: Element }[]; next: number; busy: number; stuck: boolean };

export type Fate = "counted" | "corrected" | "late";
export type State = {
  config: Config; now: number; traffic: Traffic;
  /** Durable: the source logs, the last checkpoint and the published tables survive a crash. */
  logs: Entry[][]; saved: { id: number; at: number; tasks: Record<string, Saved> } | null; store: Store;
  /** Volatile: everything here is lost when a worker dies. */
  tasks: Record<string, Task>; channels: Record<string, Element[]>; checkpoint: { id: number; acks: Record<string, Saved> } | null;
  nextCheckpoint: number; commitDue: boolean; down: number; attempt: number; stable: number;
  /** Observations for the demo. The pipeline never reads these. */
  seen: { fate: Record<number, Fate>; line: { at: number; mark: number }[]; closed: { start: number; end: number; at: number }[]; crashes: number[]; repeats: number; reread: number; log: string[] };
};
export type Store = { lastTx: number; mark: number; rows: Record<string, Partial>; matches: Record<string, number>; late: Record<string, Extract<Output, { type: "late" }>> };

const COUNTERS = ["count0", "count1", "count2"], JOINS = ["join0", "join1"], TOTALS = ["total0", "total1"];
export const SOURCES = Array.from({ length: PARTS + 1 }, (_, p) => `source${p}`);
/** Records each kind of task can handle in a second. */
export const SPEED: Record<Role["role"], number> = { source: 12, count: 4, join: 16, total: 16, sink: 48 };
const GRAPH: [string, Role, string[]][] = [
  ...SOURCES.map((id, part): [string, Role, string[]] => [id, { role: "source", part, offset: 0, high: 0, quiet: 0, idle: false, seen: {}, heat: {} }, part === REPORTS ? JOINS : [...COUNTERS, ...JOINS]]),
  ...COUNTERS.map((id): [string, Role, string[]] => [id, { role: "count", held: [] }, TOTALS]),
  ...JOINS.map((id): [string, Role, string[]] => [id, { role: "join", reports: [], payments: [] }, ["sink"]]),
  ...TOTALS.map((id): [string, Role, string[]] => [id, { role: "total", open: [] }, ["sink"]]),
  ["sink", { role: "sink", tx: [], prepared: [] }, []],
];
export const TASKS = GRAPH.map(([id]) => id);

const hash = (s: string) => { let h = 7; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return (h ^ (h >>> 13)) >>> 0; };
const pick = (list: string[], key: string) => list[hash(key) % list.length];
export const channel = (from: string, to: string) => `${from}>${to}`;

function buildTasks(saved: Record<string, Saved> | null) {
  const tasks: Record<string, Task> = {}, channels: Record<string, Element[]> = {};
  for (const [id, op, outputs] of GRAPH) {
    const inputs = GRAPH.filter(([, , to]) => to.includes(id)).map(([from]) => from);
    for (const to of outputs) channels[channel(id, to)] = [];
    const fresh: Saved = { op, mark: 0, marks: Object.fromEntries(inputs.map((i) => [i, { time: 0, idle: false }])) };
    tasks[id] = { ...structuredClone(saved ? saved[id] : fresh), id, inputs, outputs, blocked: [], outbox: [], next: 0, busy: 0, stuck: false };
  }
  return { tasks, channels };
}
export const create = (seed: number, config: Config = DEFAULTS): State => ({
  config, now: 0, traffic: newTraffic(seed), logs: SOURCES.map(() => []), saved: null, store: { lastTx: 0, mark: 0, rows: {}, matches: {}, late: {} },
  ...buildTasks(null), checkpoint: null, nextCheckpoint: 1, commitDue: false, down: 0, attempt: 1, stable: 0,
  seen: { fate: {}, line: [], closed: [], crashes: [], repeats: 0, reread: 0, log: ["The pipeline starts reading at the beginning of every log."] },
});
export const say = (s: State, text: string) => { s.seen.log = [text, ...s.seen.log].slice(0, 8); };

/** Every window an event belongs to. A session starts as one event plus the quiet gap, and grows by merging. */
export function assign(time: number, w: Windows): [number, number][] {
  if (w.kind === "session") return [[time, time + w.size]];
  const slide = w.kind === "sliding" ? w.slide : w.size, out: [number, number][] = [];
  for (let start = Math.floor(time / slide) * slide; start > time - w.size; start -= slide) out.push([start, start + w.size]);
  return out;
}
/** Sessions join when they overlap. Fixed windows only match themselves. */
const meets = (a: Partial, b: Partial, w: Windows) => a.key === b.key && (w.kind === "session" ? a.start < b.end && b.start < a.end : a.start === b.start);
const join = (a: Partial, b: Partial): Partial => ({ key: a.key, start: Math.min(a.start, b.start), end: Math.max(a.end, b.end), sum: a.sum + b.sum, count: a.count + b.count });

/** A closed window is final once lateness has also passed. Nothing for it is accepted after that. */
const expired = (end: number, mark: number, c: Config) => end + c.lateness <= mark;

function flush(s: State, task: Task, op: Count) {
  // Routing by card alone here brings the split parts of a busy card back together.
  for (const row of op.held) task.outbox.push({ to: pick(TOTALS, row.key), el: { t: "partial", row } });
  op.held = [];
}
function publish(s: State, task: Task, w: Open) {
  const { shown, dirty: _, ...row } = w;
  for (const old of shown) task.outbox.push({ to: "sink", el: { t: "out", out: { type: "row", sign: -1, row: old } } });
  task.outbox.push({ to: "sink", el: { t: "out", out: { type: "row", sign: 1, row } } });
  w.shown = [row]; w.dirty = false;
  if (!s.seen.closed.some((c) => c.start === w.start && c.end === w.end)) s.seen.closed.push({ start: w.start, end: w.end, at: s.now });
}

function onEvent(s: State, task: Task, ev: Event) {
  const c = s.config, op = task.op;
  if (op.role === "count") {
    const all = assign(ev.time, c.windows), missed = all.filter(([, end]) => expired(end, task.mark, c));
    for (const [start, end] of all) if (!expired(end, task.mark, c)) {
      let row: Partial = { key: ev.key, start, end, sum: ev.amount, count: 1 };
      op.held = op.held.filter((h) => { if (!meets(h, row, c.windows)) return true; row = join(h, row); return false; });
      op.held.push(row);
    }
    s.seen.fate[ev.id] = missed.length ? "late" : all.some(([, end]) => end <= task.mark) ? "corrected" : "counted";
    if (missed.length) task.outbox.push({ to: pick(TOTALS, ev.key), el: { t: "out", out: { type: "late", stage: "count", ev, missed } } });
  } else if (op.role === "join") {
    if (ev.time + c.lateness <= task.mark) { task.outbox.push({ to: "sink", el: { t: "out", out: { type: "late", stage: "join", ev, missed: [] } } }); return; }
    const mine = ev.kind === "report" ? op.reports : op.payments, others = ev.kind === "report" ? op.payments : op.reports;
    mine.push(ev);
    for (const o of others) {
      const [report, pay] = ev.kind === "report" ? [ev, o] : [o, ev];
      if (o.key === ev.key && pay.time >= report.time && pay.time <= report.time + c.joinWithin) task.outbox.push({ to: "sink", el: { t: "out", out: { type: "match", id: `${report.id}-${pay.id}`, key: ev.key, time: pay.time } } });
    }
  }
}

function onPartial(s: State, task: Task, row: Partial) {
  const op = task.op; if (op.role !== "total") return;
  let w: Open = { ...row, shown: [], dirty: true };
  op.open = op.open.filter((o) => { if (!meets(o, w, s.config.windows)) return true; w = { ...join(o, w), shown: [...o.shown, ...w.shown], dirty: true }; return false; });
  op.open.push(w);
  if (w.end <= task.mark) publish(s, task, w);
}

/** Time moves only when every live input agrees. Idle inputs have no vote. */
function onMark(s: State, task: Task, from: string, time: number, idle: boolean) {
  task.marks[from] = { time, idle };
  const live = Object.values(task.marks).filter((m) => !m.idle).map((m) => m.time);
  const mark = live.length ? Math.max(task.mark, Math.min(...live)) : task.mark;
  if (mark === task.mark) return;
  const c = s.config, op = task.op;
  // Partial counts were accepted under the old time, so they have to leave before the new time does.
  if (op.role === "count") flush(s, task, op);
  task.mark = mark;
  if (op.role === "total") {
    for (const w of op.open) if (w.dirty && w.end <= mark) publish(s, task, w);
    // A late event can reach back one gap into an earlier session, so sessions are kept that much longer.
    const extra = c.windows.kind === "session" ? c.windows.size : 0;
    op.open = op.open.filter((w) => !expired(w.end + extra, mark, c));
  }
  if (op.role === "join") {
    op.reports = op.reports.filter((r) => r.time + c.joinWithin + c.lateness > mark);
    op.payments = op.payments.filter((p) => p.time + c.lateness > mark);
  }
  for (const to of task.outputs) task.outbox.push({ to, el: { t: "mark", time: mark, idle: false } });
}

function onBarrier(s: State, task: Task, from: string, id: number) {
  // Reading past a barrier on one input would mix the next checkpoint's data into this one. So that input waits.
  task.blocked.push(from);
  if (task.blocked.length < task.inputs.length) return;
  task.blocked = [];
  const op = task.op;
  if (op.role === "sink") { op.prepared.push({ id, outs: op.tx, mark: task.mark }); op.tx = []; }
  acknowledge(s, task, id);
}
function acknowledge(s: State, task: Task, id: number) {
  if (s.checkpoint?.id !== id) return;
  s.checkpoint.acks[task.id] = structuredClone({ op: task.op, mark: task.mark, marks: task.marks });
  for (const to of task.outputs) task.outbox.push({ to, el: { t: "barrier", id } });
  if (Object.keys(s.checkpoint.acks).length < TASKS.length) return;
  s.saved = { id, at: s.now, tasks: s.checkpoint.acks };
  s.checkpoint = null; s.commitDue = true;
  // Below this time every counter would refuse an event, so its id no longer needs remembering.
  s.stable = Math.min(...[...COUNTERS, ...JOINS].map((t) => s.saved!.tasks[t].mark));
}

function apply(store: Store, out: Output) {
  if (out.type === "match") store.matches[out.id] = (store.matches[out.id] ?? 0) + 1;
  else if (out.type === "late") store.late[`${out.stage}-${out.ev.id}`] = out;
  else {
    const { key, start, end, sum, count } = out.row, id = `${key}|${start}|${end}`, was = store.rows[id];
    // The table adds what it is told. That is why a repeated write is visible as double counting.
    const now = { key, start, end, sum: (was?.sum ?? 0) + out.sign * sum, count: (was?.count ?? 0) + out.sign * count };
    if (now.count === 0) delete store.rows[id]; else store.rows[id] = now;
  }
}
/** Publishes prepared transactions. Each carries its checkpoint id, so committing one twice changes nothing. */
export function commit(s: State) {
  s.commitDue = false;
  const op = s.tasks.sink.op; if (op.role !== "sink" || !s.saved) return;
  for (const tx of op.prepared.filter((p) => p.id <= s.saved!.id)) if (tx.id > s.store.lastTx) {
    for (const out of tx.outs) apply(s.store, out);
    s.store.lastTx = tx.id; s.store.mark = Math.max(s.store.mark, tx.mark);
  }
  op.prepared = op.prepared.filter((p) => p.id > s.saved!.id);
}

/** Moves waiting output into bounded buffers. A task with output left over stops reading: that is backpressure. */
function drain(s: State, task: Task) {
  const full = new Set<string>();
  task.outbox = task.outbox.filter(({ to, el }) => {
    const q = s.channels[channel(task.id, to)];
    if (full.has(to) || q.length >= s.config.buffer) { full.add(to); return true; }
    q.push(el); return false;
  });
  return task.outbox.length === 0;
}

/** The run is over once the last checkpoint covers every log entry, so no later crash can bring one back. */
const drained = (s: State) => s.now >= s.config.until && !s.traffic.pending.length && !!s.saved && SOURCES.every((id, p) => (s.saved!.tasks[id].op as Source).offset === s.logs[p].length);

function readLog(s: State, task: Task, op: Source, budget: number) {
  const c = s.config, log = s.logs[op.part];
  let read = 0;
  while (read < budget && op.offset < log.length && drain(s, task)) {
    const { ev } = log[op.offset++]; read++;
    op.high = Math.max(op.high, ev.time);
    if (op.seen[ev.id] !== undefined) { s.seen.repeats++; continue; }
    op.seen[ev.id] = ev.time;
    op.heat[ev.key] = (op.heat[ev.key] ?? 0) + 1;
    if (ev.kind === "payment") task.outbox.push({ to: c.split && op.heat[ev.key] > c.hotAt ? COUNTERS[ev.id % COUNTERS.length] : pick(COUNTERS, ev.key), el: { t: "event", ev } });
    task.outbox.push({ to: pick(JOINS, ev.key), el: { t: "event", ev } });
  }
  op.quiet = read || op.offset < log.length ? 0 : op.quiet + 1;
  if (drain(s, task)) {
    const over = drained(s);
    const idle = !over && c.idleAfter > 0 && op.quiet >= c.idleAfter;
    const mark = over ? END : Math.max(task.mark, op.high - c.disorder);
    if (mark > task.mark || idle !== op.idle) for (const to of task.outputs) task.outbox.push({ to, el: { t: "mark", time: mark, idle } });
    task.mark = mark; op.idle = idle;
  }
  const keep = c.windows.size + c.joinWithin + c.lateness + c.remember;
  for (const id in op.seen) if (op.seen[id] + keep <= s.stable) delete op.seen[id];
  return read;
}

/** Lets one task handle up to `budget` records. Returns how many it handled. */
export function runTask(s: State, id: string, budget: number): number {
  const task = s.tasks[id], op = task.op;
  if (op.role === "source") {
    const cp = s.checkpoint;
    // The barrier goes into the stream between two records, and the offset is saved at exactly that point.
    if (cp && !cp.acks[id] && drain(s, task)) acknowledge(s, task, cp.id);
    const n = drain(s, task) ? readLog(s, task, op, budget) : 0;
    drain(s, task);
    return n;
  }
  let used = 0;
  while (drain(s, task)) {
    const open = task.inputs.map((_, i) => task.inputs[(i + task.next) % task.inputs.length]).filter((i) => !task.blocked.includes(i) && s.channels[channel(i, id)].length > 0);
    const from = open[0]; if (!from) break;
    const el = s.channels[channel(from, id)][0], costs = el.t === "event" || el.t === "partial" || el.t === "out";
    if (costs && used >= budget) break;
    s.channels[channel(from, id)].shift();
    if (costs) { used++; task.next = task.inputs.indexOf(from) + 1; }
    if (el.t === "event") onEvent(s, task, el.ev);
    else if (el.t === "partial") onPartial(s, task, el.row);
    else if (el.t === "mark") { onMark(s, task, from, el.time, el.idle); if (op.role === "sink" && s.config.sink === "atLeastOnce") s.store.mark = Math.max(s.store.mark, task.mark); }
    else if (el.t === "barrier") onBarrier(s, task, from, el.id);
    else if (op.role !== "sink") task.outbox.push({ to: "sink", el });
    else if (s.config.sink === "atLeastOnce") apply(s.store, el.out);
    else op.tx.push(el.out);
  }
  // Combine while busy, but never sit on a count when there is nothing left to combine it with.
  if (op.role === "count" && op.held.length && !task.outbox.length && task.inputs.every((i) => task.blocked.includes(i) || !s.channels[channel(i, id)].length)) { flush(s, task, op); drain(s, task); }
  return used;
}

export function startCheckpoint(s: State) {
  if (!s.checkpoint && !s.commitDue) s.checkpoint = { id: s.nextCheckpoint++, acks: {} };
}
/** A worker dies. Memory and buffers go with it, and so does any unfinished checkpoint. */
export function crash(s: State, downFor = 3) {
  s.down = downFor; s.checkpoint = null; s.commitDue = false; s.seen.crashes.push(s.now);
  const before = offsets(s);
  ({ tasks: s.tasks, channels: s.channels } = buildTasks(s.saved?.tasks ?? null));
  const back = before - offsets(s);
  s.seen.reread += back; s.attempt++;
  // The checkpoint may have finished just before the crash, with its results not yet published.
  commit(s);
  say(s, `A worker crashed at ${s.now} s. State goes back to ${s.saved ? `checkpoint ${s.saved.id}` : "the start"} and ${back} log entries will be read again.`);
}
const offsets = (s: State) => SOURCES.reduce((n, id) => n + (s.tasks[id].op as Source).offset, 0);
export const offsetOf = (s: State, part: number) => (s.tasks[SOURCES[part]].op as Source).offset;
export const lag = (s: State, part: number) => s.logs[part].length - offsetOf(s, part);

export type Action = { type: "crash" } | { type: "hold"; part: number; on: boolean } | { type: "hot"; key: string | null };
export function act(s: State, a: Action) {
  if (a.type === "crash") crash(s);
  else if (a.type === "hold") { s.traffic.held[a.part] = a.on; say(s, a.on ? `Partition ${a.part} is cut off at ${s.now} s. Its payments wait outside.` : `Partition ${a.part} is back at ${s.now} s and delivers everything it held.`); }
  else { s.traffic.hot = a.key; say(s, a.key ? `Card ${a.key} is now making six extra payments a second.` : "Traffic is back to normal."); }
}

export const finished = (s: State) => s.store.mark === END;
/** One second for the whole system. Changes `s`; use `step` for a copy. */
export function advance(s: State) {
  s.now++;
  if (s.now <= s.config.until) produce(s.traffic, s.now);
  else s.traffic.held.fill(false);
  deliver(s.traffic, s.logs, s.now);
  for (const id of TASKS) s.tasks[id].busy = 0;
  if (s.down > 0) s.down--;
  else {
    if (s.now % s.config.checkpointEvery === 0) startCheckpoint(s);
    // Four short turns each, so records can cross the whole pipeline within a second.
    for (let turn = 0; turn < 4; turn++) for (const id of TASKS) s.tasks[id].busy += runTask(s, id, SPEED[s.tasks[id].op.role] / 4);
    if (s.commitDue) commit(s);
  }
  for (const id of TASKS) {
    const op = s.tasks[id].op;
    if (op.role === "source") for (const k in op.heat) op.heat[k] *= 0.75;
    s.tasks[id].stuck = s.tasks[id].outbox.length > 0;
  }
  s.seen.line.push({ at: s.now, mark: Math.min(...COUNTERS.map((t) => s.tasks[t].mark)) });
}
export const step = (prev: State) => { const s = structuredClone(prev); advance(s); return s; };

/** Same traffic, same faults, any settings. Used to show what one setting changes. */
export function rerun(seed: number, config: Config, history: { at: number; action: Action }[], until: number) {
  const s = create(seed, config);
  while (s.now < until) { for (const h of history) if (h.at === s.now) act(s, h.action); advance(s); }
  for (const h of history) if (h.at === s.now) act(s, h.action);
  return s;
}
