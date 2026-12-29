import type { BuildMeta } from "../types.ts";
export default {
  slug: "offline-editor", name: "Editing together without a connection", rail: "data",
  problem: "Two people edit the same document while offline. When they reconnect, one person's work replaces the other's and nobody notices.",
  summary: "A text editor where every device has a full copy and keeps working without a network. Changes merge in any order and every device ends with the same text. It has undo that only affects your own changes, a check for silent damage, and safe removal of deleted text.",
  tryThis: [
    "Asha and Ravi are offline and have both changed the last line. Press Reconnect everyone and compare the two versions below.",
    "Take two people offline, type in all three boxes, then reconnect in any order.",
    "Type as Asha, then as Ravi, then press Undo mine for Asha. Ravi's words stay.",
    "Raise message loss to 80% and type. It takes longer, but the texts still meet.",
  ],
  decisions: [
    ["Fugue, not RGA", "In RGA, two people typing backwards in one place can get their letters mixed. Fugue records which side of a neighbour each letter was typed on, so each run stays whole."],
    ["Deletions have their own ids", "Undoing a deletion takes back that one deletion. If someone else also deleted the same word, it stays deleted."],
    ["Deleted text goes only when every device has promised not to use it", "Knowing that everyone has seen a deletion is not enough, because a change made earlier may still be on its way."],
    ["Devices compare version vectors, then send only what is missing", "Lost, repeated and late messages need no special handling. The next exchange fills the gap."],
    ["A hash tree over the visible text", "Two devices with the same changes must show the same text. If their hashes differ, a copy is damaged and is rebuilt from its log."],
    ["Hybrid clocks for the title", "The title has one value, so the later edit wins. The clock never runs behind anything a device has seen, even if its time is wrong."],
  ],
  limits: [
    "The three devices and the network are simulated in one page. There is no server and nothing is saved.",
    "The set of devices is fixed. Letting people join and leave needs rules for when a missing device stops holding up clean-up.",
    "Every character is its own change. A production version would store runs together to save memory.",
    "A deleted letter with later text attached loses its content but keeps an empty place.",
    "Text only: no bold, links or comments.",
  ],
  topics: ["CRDTs", "Collaborative document editing", "Google Docs with offline edits", "Conflict resolution", "Hybrid logical clocks", "Vector clocks", "Logical versus physical clocks", "Causal consistency", "Eventual consistency", "Anti-entropy and reconciliation", "Merkle trees", "Merkle-tree repair", "Network partitions", "Out-of-order events", "Text editor with undo and redo", "Unicode, UTF-8, code points, grapheme clusters"],
  excerpt: `/** Applies waiting changes once everything their author had seen is here. */
function settle(w: World, d: Device) {
  for (let moved = true; moved; ) {
    moved = false;
    d.pending = d.pending.filter((o) => {
      if (has(d.has, keyOf(o))) return false;
      if ((d.has[o.site] ?? 0) !== o.seq - 1 || !o.parents.every((k) => has(d.has, k))) return true;
      accept(d, o); tickClock(w, d, o.stamp); moved = true;
      return false;
    });
  }
}`,
} satisfies BuildMeta;
