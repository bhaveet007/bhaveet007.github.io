/** The world around the Raft nodes: a network that delays, drops, repeats and splits, plus clients that retry. */
import type { Op } from "./checker.ts";
import { crash, createNode, receive, request, restart, termAt, tick, type IO, type Msg, type RaftNode, type Reply, type Request } from "./engine.ts";

export type Wire = { id: number; sent: number; due: number; from: number; to: number } & ({ kind: "peer"; msg: Msg } | { kind: "request"; body: Request } | { kind: "reply"; body: Reply });
export type Client = { id: string; seq: number; op: number | null; target: number; pinned: boolean; sentAt: number; auto: boolean; wakeAt: number };
export type Config = { loss: number; repeat: number; minDelay: number; maxDelay: number; unsafeReads: boolean; snapshotEvery: number };
export type World = {
  now: number; seed: number; nextId: number; nodes: RaftNode[]; side: number[]; wire: Wire[]; clients: Client[]; ops: Op[];
  /** False once old history was dropped, so the checker must not assume keys start empty. */
  whole: boolean; writes: number; config: Config; events: { id: number; at: number; text: string }[]; scenario: Scenario | null;
};
type Scenario = { step: 1 | 2 | 3; old: number; since: number };

export const KEYS = ["x", "y"], YOU = "You";
const RETRY = 45, PEER = -1;
export const name = (id: number) => `N${id + 1}`;

/** Mulberry32. The state lives in the world, so copying the world copies its future too. */
export function random(w: { seed: number }) {
  w.seed = (w.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(w.seed ^ (w.seed >>> 15), 1 | w.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function createWorld(seed: number, config: Partial<Config> = {}, clients = ["A", "B"], size = 5): World {
  const w: World = {
    now: 0, seed, nextId: 1, nodes: [], side: Array(size).fill(0), wire: [], ops: [], whole: true, writes: 0, events: [], scenario: null,
    clients: [YOU, ...clients].map((id, i) => ({ id, seq: 0, op: null, target: i % size, pinned: false, sentAt: 0, auto: id !== YOU, wakeAt: 60 + i * 9 })),
    config: { loss: 0, repeat: 0, minDelay: 4, maxDelay: 9, unsafeReads: false, snapshotEvery: 12, ...config },
  };
  for (let i = 0; i < size; i++) w.nodes.push(createNode(i, size, { now: 0, rand: () => random(w) }));
  return w;
}
export function log(w: World, text: string) { w.events.unshift({ id: w.nextId++, at: w.now, text }); w.events.length = Math.min(w.events.length, 12); }

function post(w: World, from: number, to: number, body: { kind: "peer"; msg: Msg } | { kind: "request"; body: Request } | { kind: "reply"; body: Reply }) {
  const { loss, repeat, minDelay, maxDelay } = w.config;
  const copies = random(w) < repeat ? 2 : 1;
  for (let i = 0; i < copies; i++) {
    const due = w.now + minDelay + Math.floor(random(w) * (maxDelay - minDelay + 1));
    if (random(w) >= loss) w.wire.push({ id: w.nextId++, sent: w.now, due, from, to, ...body });
  }
}
const ioFor = (w: World, n: RaftNode): IO => ({
  now: w.now, rand: () => random(w), unsafeReads: w.config.unsafeReads, snapshotEvery: w.config.snapshotEvery,
  send: (to, msg) => post(w, n.id, to, { kind: "peer", msg }),
  reply: (body) => post(w, n.id, PEER, { kind: "reply", body }),
});

export function crashNode(w: World, id: number) { if (w.nodes[id].up) { crash(w.nodes[id]); log(w, `${name(id)} crashed. Its disk is kept, its memory is gone.`); } }
export function restartNode(w: World, id: number) { if (!w.nodes[id].up) { restart(w.nodes[id], ioFor(w, w.nodes[id])); log(w, `${name(id)} restarted from its disk.`); } }
export function split(w: World, side: number[]) {
  w.side = side;
  const group = (s: number) => side.flatMap((x, i) => (x === s ? [name(i)] : [])).join(", ");
  log(w, new Set(side).size > 1 ? `Network split: ${group(0)} | ${group(1)}.` : "Network healed. Every node can reach every other.");
}
/** Two nodes can both believe they lead. The one with the higher term is right. */
export const currentLeader = (w: World) => w.nodes.filter((n) => n.up && n.role === "leader").sort((a, b) => b.disk.term - a.disk.term)[0] ?? null;

/** Starts an operation. `at` pins it to one node, so it never follows a redirect. */
export function start(w: World, clientId: string, kind: Op["kind"], key: string, at: number | null = null) {
  const c = w.clients.find((x) => x.id === clientId)!;
  if (c.op !== null) return;
  const op: Op = { id: w.nextId++, client: c.id, kind, key, value: kind === "put" ? String(++w.writes) : null, start: w.now, end: null };
  w.ops.push(op); c.op = op.id; c.seq++; c.pinned = at !== null; if (at !== null) c.target = at;
  sendRequest(w, c, op);
}
function sendRequest(w: World, c: Client, op: Op) { c.sentAt = w.now; post(w, PEER, c.target, { kind: "request", body: { client: c.id, seq: c.seq, key: op.key, value: op.value } }); }
/** Stops waiting. The write may still land later, which is why its end stays empty in the history. */
export function giveUp(w: World, clientId: string) { const c = w.clients.find((x) => x.id === clientId)!; c.op = null; c.pinned = false; }

function onReply(w: World, r: Reply) {
  const c = w.clients.find((x) => x.id === r.client)!;
  if (c.op === null || c.seq !== r.seq) return;
  if (!r.ok) {
    if (!c.pinned && r.from === c.target && r.leader !== null && r.leader !== c.target) { c.target = r.leader; c.sentAt = w.now - RETRY + 4; }
    return;
  }
  const op = w.ops.find((o) => o.id === c.op)!;
  op.end = w.now; if (op.kind === "get") op.value = r.value;
  c.op = null; c.pinned = false; c.wakeAt = w.now + 10 + Math.floor(random(w) * 50);
}
function runClient(w: World, c: Client) {
  if (c.op === null) { if (c.auto && w.now >= c.wakeAt) start(w, c.id, random(w) < 0.5 ? "put" : "get", KEYS[Math.floor(random(w) * KEYS.length)]); return; }
  if (w.now - c.sentAt < RETRY) return;
  const lastTry = w.nodes[c.target];
  if (!c.pinned && !(lastTry.up && lastTry.role === "leader" && random(w) < 0.4)) c.target = (c.target + 1 + Math.floor(random(w) * (w.nodes.length - 1))) % w.nodes.length;
  sendRequest(w, c, w.ops.find((o) => o.id === c.op)!);
}

/** Drops old history, but only at a moment no finished operation spans. Cutting anywhere else could make a correct history look wrong. */
export function trim(w: World, keep = 60) {
  const finished = w.ops.filter((o) => o.end !== null);
  for (let i = finished.length - keep; i > 0; i--) {
    const t = finished[i].start;
    if (finished.some((o) => o.start < t && o.end! >= t)) continue;
    w.ops = w.ops.filter((o) => o.end === null || o.start >= t); w.whole = false;
    return;
  }
}

/** Shows why reads need a check: cut the leader off, write through its replacement, then ask the old leader. */
export function startStaleRead(w: World) {
  const l = currentLeader(w); if (!l) return;
  if (w.clients[0].op !== null) giveUp(w, YOU);
  const mate = w.nodes.find((n) => n.id !== l.id && n.up)!.id;
  split(w, w.nodes.map((n) => (n.id === l.id || n.id === mate ? 0 : 1)));
  w.scenario = { step: 1, old: l.id, since: w.now };
}
function runScenario(w: World) {
  const s = w.scenario!, you = w.clients[0], l = currentLeader(w);
  if (new Set(w.side).size < 2) { w.scenario = null; return; }
  if (s.step === 1 && you.op === null && l && l.id !== s.old && termAt(l, l.commit) === l.disk.term) {
    log(w, `${name(l.id)} now leads the larger side. You write x there.`);
    start(w, YOU, "put", "x", l.id); w.scenario = { ...s, step: 2, since: w.now };
  } else if (s.step === 2 && you.op === null && w.now >= you.wakeAt) {
    log(w, `Saved. You now read x from ${name(s.old)}, which still thinks it leads.`);
    start(w, YOU, "get", "x", s.old); w.scenario = { ...s, step: 3, since: w.now };
  } else if (s.step === 3 && (you.op === null || w.now - s.since > 120)) {
    log(w, you.op === null ? `${name(s.old)} answered without asking anyone.` : `${name(s.old)} cannot reach a majority, so it does not answer. No answer is better than a wrong one.`);
    w.scenario = null;
  }
}

/** Moves the world forward one tick, in place. */
export function advance(w: World) {
  w.now++;
  const due = w.wire.filter((m) => m.due <= w.now);
  w.wire = w.wire.filter((m) => m.due > w.now);
  const before = w.nodes.map((n) => n.role);
  for (const m of due) {
    if (m.kind === "reply") onReply(w, m.body);
    else if (m.kind === "request") request(w.nodes[m.to], m.body, ioFor(w, w.nodes[m.to]));
    else if (w.side[m.from] === w.side[m.to]) receive(w.nodes[m.to], m.msg, ioFor(w, w.nodes[m.to]));
  }
  for (const n of w.nodes) tick(n, ioFor(w, n));
  for (const c of w.clients) runClient(w, c);
  if (w.scenario) runScenario(w);
  w.nodes.forEach((n, i) => { if (n.role === "leader" && before[i] !== "leader") log(w, `${name(i)} won the election for term ${n.disk.term}.`); });
}
/** The same, without touching the world it was given. This is what the interface uses. */
export function change(w: World, fn: (w: World) => void): World { const next = structuredClone(w); fn(next); return next; }
