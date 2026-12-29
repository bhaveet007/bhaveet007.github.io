/**
 * Raft for one node. Every function takes the node, changes it, and sends messages through `io`.
 * Time, randomness and the network all come from outside, so a run can be replayed exactly from a seed.
 */
export type Put = { client: string; seq: number; key: string; value: string };
/** `cmd` is null for the empty entry a new leader writes to find out what is committed. */
export type Entry = { index: number; term: number; cmd: Put | null };
export type Snapshot = { index: number; term: number; data: Record<string, string>; sessions: Record<string, number> };
export type Role = "follower" | "candidate" | "leader";
type PendingRead = { client: string; seq: number; key: string; index: number; round: number };

export type Msg =
  | { type: "vote?"; term: number; from: number; lastIndex: number; lastTerm: number }
  | { type: "vote"; term: number; from: number; granted: boolean }
  | { type: "append?"; term: number; from: number; prev: number; prevTerm: number; entries: Entry[]; commit: number; round: number }
  | { type: "append"; term: number; from: number; ok: boolean; match: number; hint: number; round: number }
  | { type: "snapshot?"; term: number; from: number; snap: Snapshot; round: number };
export type Request = { client: string; seq: number; key: string; value: string | null };
export type Reply = { client: string; seq: number; from: number; ok: boolean; value: string | null; leader: number | null };

export type RaftNode = {
  id: number; size: number; up: boolean;
  /** Survives a crash. `base` is the entry just before the first one still in the log. */
  disk: { term: number; votedFor: number | null; base: { index: number; term: number }; log: Entry[]; snap: Snapshot };
  /** Everything below is memory and is lost in a crash. */
  role: Role; leader: number | null; commit: number; data: Record<string, string>; sessions: Record<string, number>;
  votes: number[]; next: number[]; match: number[]; acked: number[]; round: number; reads: PendingRead[];
  electionAt: number; heartbeatAt: number; repeats: number;
};
export type IO = { now: number; rand: () => number; send: (to: number, m: Msg) => void; reply: (r: Reply) => void; unsafeReads: boolean; snapshotEvery: number };

export const HEARTBEAT = 18, ELECTION = 60;
/** Entries kept behind a snapshot, so a follower that is only slightly behind does not need the whole snapshot. */
const KEEP = 4, BATCH = 8;

export const lastIndex = (n: RaftNode) => n.disk.base.index + n.disk.log.length;
export const entryAt = (n: RaftNode, i: number): Entry | undefined => n.disk.log[i - n.disk.base.index - 1];
export const termAt = (n: RaftNode, i: number) => (i === n.disk.base.index ? n.disk.base.term : entryAt(n, i)?.term);
const majority = (n: RaftNode) => Math.floor(n.size / 2) + 1;
const others = (n: RaftNode) => Array.from({ length: n.size }, (_, i) => i).filter((i) => i !== n.id);
/** Each wait is random, so two nodes rarely stand for election at the same moment. */
const restTimer = (n: RaftNode, io: Pick<IO, "now" | "rand">) => { n.electionAt = io.now + ELECTION + Math.floor(io.rand() * ELECTION); };

const memory = (snap: Snapshot) => ({
  role: "follower" as Role, leader: null, commit: snap.index, data: { ...snap.data }, sessions: { ...snap.sessions },
  votes: [], next: [], match: [], acked: [], round: 0, reads: [], electionAt: 0, heartbeatAt: 0,
});
export function createNode(id: number, size: number, io: Pick<IO, "now" | "rand">): RaftNode {
  const snap: Snapshot = { index: 0, term: 0, data: {}, sessions: {} };
  const n: RaftNode = { id, size, up: true, disk: { term: 0, votedFor: null, base: { index: 0, term: 0 }, log: [], snap }, ...memory(snap), repeats: 0 };
  restTimer(n, io);
  return n;
}
export function crash(n: RaftNode) { n.up = false; Object.assign(n, memory(n.disk.snap)); }
export function restart(n: RaftNode, io: Pick<IO, "now" | "rand">) { n.up = true; restTimer(n, io); }

function follow(n: RaftNode, term: number) {
  if (term > n.disk.term) { n.disk.term = term; n.disk.votedFor = null; n.leader = null; }
  n.role = "follower"; n.votes = []; n.reads = [];
}
function campaign(n: RaftNode, io: IO) {
  n.role = "candidate"; n.leader = null; n.disk.term++; n.disk.votedFor = n.id; n.votes = [n.id];
  restTimer(n, io);
  const last = lastIndex(n);
  for (const to of others(n)) io.send(to, { type: "vote?", term: n.disk.term, from: n.id, lastIndex: last, lastTerm: termAt(n, last)! });
}
function lead(n: RaftNode, io: IO) {
  n.role = "leader"; n.leader = n.id; n.reads = []; n.round = 0;
  n.next = Array(n.size).fill(lastIndex(n) + 1); n.match = Array(n.size).fill(0); n.acked = Array(n.size).fill(0);
  append(n, null);
  broadcast(n, io);
}
const append = (n: RaftNode, cmd: Put | null) => { n.disk.log.push({ index: lastIndex(n) + 1, term: n.disk.term, cmd }); };

function sendTo(n: RaftNode, to: number, io: IO) {
  const prev = n.next[to] - 1, common = { term: n.disk.term, from: n.id, round: n.round };
  if (prev < n.disk.base.index) return io.send(to, { type: "snapshot?", ...common, snap: n.disk.snap });
  const from = prev - n.disk.base.index;
  io.send(to, { type: "append?", ...common, prev, prevTerm: termAt(n, prev)!, entries: n.disk.log.slice(from, from + BATCH), commit: n.commit });
}
function broadcast(n: RaftNode, io: IO) { n.heartbeatAt = io.now + HEARTBEAT; for (const to of others(n)) sendTo(n, to, io); }

export function tick(n: RaftNode, io: IO) {
  if (!n.up) return;
  if (n.role === "leader") { if (io.now >= n.heartbeatAt) broadcast(n, io); }
  else if (io.now >= n.electionAt) campaign(n, io);
}

export function receive(n: RaftNode, m: Msg, io: IO) {
  if (!n.up) return;
  if (m.term > n.disk.term) follow(n, m.term);
  if (m.type === "vote?") return onVoteRequest(n, m, io);
  if (m.type === "append?") return onAppend(n, m, io);
  if (m.type === "snapshot?") return onSnapshot(n, m, io);
  if (m.term < n.disk.term) return; // An answer to a question from an earlier term says nothing about this one.
  if (m.type === "vote" && n.role === "candidate" && m.granted) {
    if (!n.votes.includes(m.from)) n.votes.push(m.from);
    if (n.votes.length >= majority(n)) lead(n, io);
  }
  if (m.type === "append" && n.role === "leader") onAppendReply(n, m, io);
}

function onVoteRequest(n: RaftNode, m: Extract<Msg, { type: "vote?" }>, io: IO) {
  const last = lastIndex(n), mine = termAt(n, last)!;
  // Refusing a candidate with an older log is what keeps confirmed writes: a majority holds them, and a majority must agree.
  const upToDate = m.lastTerm > mine || (m.lastTerm === mine && m.lastIndex >= last);
  const granted = m.term === n.disk.term && upToDate && (n.disk.votedFor === null || n.disk.votedFor === m.from);
  if (granted) { n.disk.votedFor = m.from; restTimer(n, io); }
  io.send(m.from, { type: "vote", term: n.disk.term, from: n.id, granted });
}

function onAppend(n: RaftNode, m: Extract<Msg, { type: "append?" }>, io: IO) {
  const answer = (ok: boolean, match: number, hint: number) => io.send(m.from, { type: "append", term: n.disk.term, from: n.id, ok, match, hint, round: m.round });
  if (m.term < n.disk.term) return answer(false, 0, 0);
  follow(n, m.term); n.leader = m.from; restTimer(n, io);
  let { prev, prevTerm, entries } = m;
  const { base } = n.disk;
  // Entries at or before our base are committed and already folded into the snapshot.
  if (prev < base.index) { entries = entries.slice(base.index - prev); prev = base.index; prevTerm = base.term; }
  const have = termAt(n, prev);
  if (have !== prevTerm) {
    // Point the leader at the start of the disagreeing term, so it skips back a term at a time and not one entry.
    let hint = have === undefined ? lastIndex(n) + 1 : prev;
    if (have !== undefined) while (hint > base.index + 1 && termAt(n, hint - 1) === have) hint--;
    return answer(false, 0, hint);
  }
  for (const e of entries) {
    if (termAt(n, e.index) === e.term) continue; // A late or repeated message must not cut off entries that came after it.
    n.disk.log.length = e.index - base.index - 1;
    n.disk.log.push(e);
  }
  const match = prev + entries.length;
  commitTo(n, Math.min(m.commit, match), io);
  answer(true, match, 0);
}

function onSnapshot(n: RaftNode, m: Extract<Msg, { type: "snapshot?" }>, io: IO) {
  const { snap } = m, d = n.disk;
  if (m.term === d.term) {
    follow(n, m.term); n.leader = m.from; restTimer(n, io);
    if (snap.index > n.commit) {
      // Keep whatever follows the snapshot if our log agrees with it. Otherwise start again from it.
      if (termAt(n, snap.index) !== snap.term) { d.log = []; d.base = { index: snap.index, term: snap.term }; }
      d.snap = snap; n.commit = snap.index; n.data = { ...snap.data }; n.sessions = { ...snap.sessions };
    }
  }
  io.send(m.from, { type: "append", term: d.term, from: n.id, ok: m.term === d.term, match: snap.index, hint: 0, round: m.round });
}

function onAppendReply(n: RaftNode, m: Extract<Msg, { type: "append" }>, io: IO) {
  n.acked[m.from] = Math.max(n.acked[m.from], m.round);
  if (m.ok) {
    n.match[m.from] = Math.max(n.match[m.from], m.match);
    n.next[m.from] = Math.max(n.next[m.from], n.match[m.from] + 1);
    advanceCommit(n, io);
  } else n.next[m.from] = Math.max(n.match[m.from] + 1, Math.min(m.hint, lastIndex(n) + 1));
  if (!m.ok || (n.next[m.from] <= lastIndex(n) && m.match > 0)) sendTo(n, m.from, io);
  answerReads(n, io);
}

/** An entry is committed once a majority stores it, but only entries from this leader's own term are counted. */
function advanceCommit(n: RaftNode, io: IO) {
  for (let i = lastIndex(n); i > n.commit; i--) {
    // An older entry can sit on a majority and still be overwritten by a later leader.
    // It becomes safe only when an entry from the current term is committed after it.
    if (termAt(n, i) !== n.disk.term) return;
    const stored = 1 + others(n).filter((p) => n.match[p] >= i).length;
    if (stored >= majority(n)) return commitTo(n, i, io);
  }
}

function commitTo(n: RaftNode, index: number, io: IO) {
  while (n.commit < index) {
    const e = entryAt(n, ++n.commit)!;
    if (!e.cmd) continue;
    const { client, seq, key, value } = e.cmd;
    // A client that heard nothing sends again, so one write can be in the log twice. Only the first copy counts.
    if (seq > (n.sessions[client] ?? 0)) { n.data[key] = value; n.sessions[client] = seq; } else n.repeats++;
    if (n.role === "leader") io.reply({ client, seq, from: n.id, ok: true, value, leader: n.id });
  }
  if (n.commit - n.disk.snap.index >= io.snapshotEvery) compact(n);
}

function compact(n: RaftNode) {
  const d = n.disk;
  d.snap = { index: n.commit, term: termAt(n, n.commit)!, data: { ...n.data }, sessions: { ...n.sessions } };
  const cut = Math.max(d.base.index, n.commit - KEEP), term = termAt(n, cut)!;
  d.log = d.log.slice(cut - d.base.index);
  d.base = { index: cut, term };
}

export function request(n: RaftNode, r: Request, io: IO) {
  if (!n.up) return;
  const { client, seq, key, value } = r, say = (ok: boolean, v: string | null) => io.reply({ client, seq, from: n.id, ok, value: v, leader: n.leader });
  if (n.role !== "leader") return say(false, null);
  if (value !== null) {
    if (seq <= (n.sessions[client] ?? 0)) return say(true, value);
    append(n, { client, seq, key, value });
    return broadcast(n, io);
  }
  // The unsafe shortcut: "I was leader a moment ago, so my copy must be current."
  if (io.unsafeReads) return say(true, n.data[key] ?? null);
  // A new leader does not know the latest commit until it has committed something itself.
  if (termAt(n, n.commit) !== n.disk.term) return;
  n.round++;
  if (!n.reads.some((p) => p.client === client && p.seq === seq)) n.reads.push({ client, seq, key, index: n.commit, round: n.round });
  broadcast(n, io);
}

/** A read is answered only after a majority has replied to a message sent after the read arrived. That proves nobody replaced us. */
function answerReads(n: RaftNode, io: IO) {
  const confirmed = [...n.acked.map((r, i) => (i === n.id ? n.round : r))].sort((a, b) => b - a)[majority(n) - 1];
  for (const r of n.reads.filter((p) => p.round <= confirmed && p.index <= n.commit)) io.reply({ client: r.client, seq: r.seq, from: n.id, ok: true, value: n.data[r.key] ?? null, leader: n.id });
  n.reads = n.reads.filter((p) => p.round > confirmed || p.index > n.commit);
}
