import type { BuildMeta } from "../types";

export default {
  slug: "raft-kv",
  name: "A key-value store that survives losing machines",
  rail: "dist",
  problem: "When a network splits, copies of the same data can disagree, and a write the customer was told is saved can quietly disappear.",
  summary: "Five nodes keep one shared log using the Raft algorithm. A write is confirmed only after a majority has stored it, so any two nodes can fail without losing it. A checker watches what the clients saw and says whether the store ever gave an impossible answer.",
  tryThis: [
    "Press \"Try a stale read\". The old leader is cut off and cannot confirm it still leads, so it refuses to answer.",
    "Turn on \"Skip the leader check on reads\" and press it again. Now the old leader answers with old data and the checker names the bad read.",
    "Crash the leader. The others wait, hold an election, and carry on with every confirmed write in place.",
    "Crash three nodes and write a key. Nothing is confirmed until a third node comes back.",
  ],
  decisions: [
    ["Reads ask a majority first", "A leader that has been replaced does not know it yet. One round of messages proves it still leads, at the cost of one network round trip per read."],
    ["Only entries from the current term are counted", "An older entry can be on a majority and still be overwritten. Committing it only through a newer entry closes that gap, and there is a test for exactly this case."],
    ["Client sessions are part of the replicated state", "Clients send again when they hear nothing. Each write carries a client name and number, so a repeated write changes nothing, even after a new leader takes over."],
    ["A few log entries are kept behind each snapshot", "A follower that is slightly behind can catch up from the log. Only one that was away for long needs the whole snapshot."],
    ["The checker sees only what clients saw", "It never looks inside the nodes. A bug in the store cannot hide from it by also being in the check."],
  ],
  limits: [
    "The network, clock and disks are simulated in one browser tab. Nothing is sent over a real network.",
    "Saving to disk is treated as instant and always successful.",
    "The set of nodes is fixed. Adding or removing nodes while running is not built.",
    "There is no pre-vote step, so a node returning from a split can force one extra election.",
    "Old client history is dropped after a while to keep the checker fast, so it judges recent operations and not the whole session.",
  ],
  topics: [
    "Consensus concepts: Paxos and Raft", "Raft (2014)", "Leader election", "Failover and leader election", "Log replication", "Replicated state machines", "Quorums", "Quorum intersection maths",
    "Linearizability", "Linearizability testing (Jepsen)", "Network partitions", "Split-brain prevention", "Stale reads", "Idempotency and duplicate execution", "Timeout with unknown outcome", "Partial failure",
    "Checkpoints and crash recovery", "Deterministic simulation testing", "Property-based testing", "Chaos and fault-injection testing",
  ],
  excerpt: `/** An entry is committed once a majority stores it, but only entries from this leader's own term are counted. */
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
}`,
} satisfies BuildMeta;
