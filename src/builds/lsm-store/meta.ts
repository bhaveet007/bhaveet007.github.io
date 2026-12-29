import type { BuildMeta } from "../types";

export default {
  slug: "lsm-store",
  name: "A storage engine that survives a power cut",
  rail: "data",
  problem: "Changing data in place means many small writes scattered over the disk, and a power cut in the middle of one can leave a record half old and half new.",
  summary: "This engine never changes data in place. Each write goes to a log first, then to memory, and memory is saved as sorted files that are merged in the background. The disk underneath can lose power at any byte, and the tests cut it at every one.",
  tryThis: [
    "Press \"Cut the power\", see what was left on the disk, then turn it back on. With a sync on every write, nothing confirmed is lost.",
    "Set syncing to \"Never\" and cut the power again. The newest confirmed writes are gone, but what remains is still correct.",
    "Read a key that was never written. The Bloom filters rule out most tables without touching the disk. Turn them off and read again.",
    "Switch between levelled and tiered merging. Both get the same writes, and the table compares what each one costs.",
  ],
  decisions: [
    ["Log first, then memory", "Appending to one file is a single small write. If the power goes, the log is enough to rebuild memory."],
    ["A checksum on every record and block", "A half-written record fails its checksum. Recovery stops there and trims the file, so later writes stay reachable."],
    ["One small file decides which tables count", "A new list of tables is written beside the old one and renamed over it. Readers see the old version or the new one, never a mixture."],
    ["Delete markers stay until nothing older is left", "Dropping a marker early would bring the deleted value back from a deeper table."],
    ["Merging keeps versions that open snapshots need", "Every row has a sequence number. A version is dropped only when no snapshot and no current read could see it."],
  ],
  limits: [
    "The files, bytes and checksums are real, but the disk is simulated in memory and disappears when you leave the page.",
    "A power cut keeps the first part of the unsynced data. Real disks can also write blocks out of order.",
    "Renames, deletes and trims are treated as permanent at once. On a real file system the folder needs a sync too.",
    "Merging runs in turn with writes, not in a background thread, and there is no compression.",
    "Sizes are tiny so you can watch it work. Compare the two strategies with each other, not with a real database.",
  ],
  topics: [
    "Log-structured storage", "Compaction and LSM trees", "LSM trees versus B-trees", "Write-ahead logging", "Checkpoints and crash recovery", "Page cache and fsync", "Bloom filters", "Bloom filters and false-positive probability",
    "Hash functions and collisions", "MVCC", "K-way merge", "Iterators and generators", "Binary search templates", "Buffer and binary data", "Vacuum/compaction concepts", "Deterministic simulation testing", "Property-based testing", "Chaos and fault-injection testing",
  ],
  excerpt: `/** The manifest names the files that count. Replacing it with one rename switches versions in a single step. */
function commit(s: Store, tables: Table[], wal: number, flushed: number) {
  const w = new Writer().u32(wal).u32(s.nextId).u32(flushed).u16(tables.length);
  for (const t of tables) w.u32(t.id).u8(t.level);
  append(s.disk, "manifest.new", seal(w.bytes())); sync(s.disk, "manifest.new"); rename(s.disk, "manifest.new", "manifest");
  s.tables = tables; s.wal = wal; s.flushed = flushed;
}
export function flush(s: Store) {
  if (!s.mem.length) return;
  const table = writeTable(s, s.mem, 0), old = walName(s.wal);
  commit(s, order([...s.tables, table]), s.wal + 1, s.seq);
  s.durable = s.seq; s.mem = []; s.memBytes = 0;
  s.last = { kind: "flush", from: -1, to: 0, inputs: [], outputs: [table.id], dropped: 0 };
  // Only now is the old log useless. Deleting it any earlier would open a gap where a power cut loses data.
  if (s.disk.files[old]) remove(s.disk, old);
}`,
} satisfies BuildMeta;
