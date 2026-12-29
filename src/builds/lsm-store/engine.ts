/** A log-structured merge tree over a simulated disk. The files and bytes are real, only the device under them is not. */
import { append, createDisk, read, remove, rename, sync, truncate, used, type Disk } from "./disk.ts";
import { decodeTail, encodeTable, mayContain, Reader, seal, unseal, Writer, type Row, type Table } from "./format.ts";

export type SyncMode = "each" | "batch" | "never";
export type Strategy = "levelled" | "tiered";
export type Options = { sync: SyncMode; strategy: Strategy; bloom: boolean; memtable: number; table: number; level1: number };
export type Change = { kind: "flush" | "compact"; from: number; to: number; inputs: number[]; outputs: number[]; dropped: number };
export type Store = {
  disk: Disk; opts: Options; mem: Row[]; memBytes: number; tables: Table[]; wal: number; nextId: number; seq: number;
  /** The newest write held in tables. Everything later exists only in memory and the log. */
  flushed: number;
  /** The newest write that would survive a power cut right now. */
  durable: number;
  snapshots: number[]; cursor: Record<number, string>; last: Change | null;
  stats: { user: number; gets: number; blocks: number; skips: number; wasted: number };
};
export const OPTIONS: Options = { sync: "each", strategy: "levelled", bloom: true, memtable: 1024, table: 2048, level1: 4096 };
/** Files allowed in level 0 (or in one tier), and how much larger each level is than the one above. */
export const FANOUT = 4;
const BATCH = 8, tableName = (id: number) => `table-${id}`, walName = (id: number) => `log-${id}`;

export const createStore = (opts: Partial<Options> = {}): Store => open(createDisk(), opts).store;

/** Finds the first position where `key` at `seq` or older could be. Rows sort by key, then newest first. */
function locate(rows: Row[], key: string, seq: number) {
  let lo = 0, hi = rows.length;
  while (lo < hi) { const mid = (lo + hi) >> 1, r = rows[mid]; if (r.key < key || (r.key === key && r.seq > seq)) lo = mid + 1; else hi = mid; }
  return lo;
}
const visible = (rows: Row[], key: string, seq: number): Row | undefined => { const r = rows[locate(rows, key, seq)]; return r?.key === key ? r : undefined; };
const remember = (s: Store, r: Row) => { s.mem.splice(locate(s.mem, r.key, r.seq), 0, r); s.memBytes += r.key.length + (r.value?.length ?? 0) + 9; };

/** Once this returns, the write is acknowledged. A null value deletes the key. */
export function put(s: Store, key: string, value: string | null) {
  const row = { key, seq: s.seq + 1, value }, log = walName(s.wal);
  // The log comes first. If the power goes before the table is written, the log is enough to rebuild memory.
  append(s.disk, log, seal(new Writer().row(row).bytes()));
  if (s.opts.sync === "each" || (s.opts.sync === "batch" && row.seq - s.durable >= BATCH)) { sync(s.disk, log); s.durable = row.seq; }
  s.seq = row.seq; s.stats.user += key.length + (value?.length ?? 0);
  remember(s, row);
  if (s.memBytes >= s.opts.memtable) flush(s);
}

function writeTable(s: Store, rows: Row[], level: number): Table {
  const id = s.nextId++, { file, tail } = encodeTable(rows);
  append(s.disk, tableName(id), file); sync(s.disk, tableName(id));
  return { id, level, ...tail };
}
/** The manifest names the files that count. Replacing it with one rename switches versions in a single step. */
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
}
/** Newest data first, which is the order a read must search in. */
const order = (tables: Table[]) => tables.sort((a, b) => a.level - b.level || b.id - a.id);

export type Recovery = { replayed: number; tornBytes: number; orphans: number };
/** Opens a store from whatever is on the disk, including the mess a power cut leaves. */
export function open(disk: Disk, opts: Partial<Options> = {}): { store: Store; recovery: Recovery } {
  const s: Store = { disk, opts: { ...OPTIONS, ...opts }, mem: [], memBytes: 0, tables: [], wal: 1, nextId: 1, seq: 0, flushed: 0, durable: 0, snapshots: [], cursor: {}, last: null, stats: { user: 0, gets: 0, blocks: 0, skips: 0, wasted: 0 } };
  if (disk.files.manifest) {
    const m = unseal(read(disk, "manifest")); if (!m) throw new Error("manifest is damaged");
    const r = new Reader(m.body); s.wal = r.u32(); s.nextId = r.u32(); s.seq = s.flushed = r.u32();
    s.tables = Array.from({ length: r.u16() }, () => { const id = r.u32(), level = r.u8(); return decodeTail(id, level, read(disk, tableName(id))); });
  }
  // Files the manifest does not name were being written, or were about to be deleted, when the power went.
  const live = new Set(["manifest", walName(s.wal), ...s.tables.map((t) => tableName(t.id))]), orphans = Object.keys(disk.files).filter((f) => !live.has(f));
  for (const f of orphans) remove(disk, f);
  let at = 0, replayed = 0, tornBytes = 0;
  if (disk.files[walName(s.wal)]) {
    const bytes = read(disk, walName(s.wal));
    for (let rec = unseal(bytes); rec; rec = unseal(bytes.subarray(at))) { const row = new Reader(rec.body).row(); remember(s, row); s.seq = row.seq; at += rec.size; replayed++; }
    tornBytes = bytes.length - at;
    // Cut the torn end off, or new records would land behind it where the next recovery cannot reach them.
    if (tornBytes) truncate(disk, walName(s.wal), at);
  }
  s.durable = s.seq;
  return { store: s, recovery: { replayed, tornBytes, orphans: orphans.length } };
}

function block(s: Store, t: Table, i: number): Row[] {
  const { at, length } = t.index[i], b = unseal(read(s.disk, tableName(t.id), at, length));
  if (!b) throw new Error(`table ${t.id} has a damaged block`);
  const r = new Reader(b.body), rows: Row[] = [];
  while (r.more) rows.push(r.row());
  return rows;
}
/** The index holds only the first key of each block. The right block is the last one that starts at or before the key. */
function blockFor(t: Table, key: string) {
  let lo = 0, hi = t.index.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (t.index[mid].key <= key) lo = mid; else hi = mid - 1; }
  return lo;
}

export type Look = { table: number; level: number; result: "range" | "bloom" | "miss" | "found" };
export type Trace = { value: string | null; source: "memory" | "table" | "nowhere"; looks: Look[]; deleted: boolean };
/** Reads a key as of `seq`, and records what each table cost. */
export function get(s: Store, key: string, seq = Infinity): Trace {
  s.stats.gets++;
  const looks: Look[] = [], recent = visible(s.mem, key, seq);
  if (recent) return { value: recent.value, source: "memory", looks, deleted: recent.value === null };
  for (const t of s.tables) {
    const look = (result: Look["result"]) => looks.push({ table: t.id, level: t.level, result });
    if (key < t.min || key > t.max) { look("range"); continue; }
    if (s.opts.bloom && !mayContain(t.bloom, key)) { s.stats.skips++; look("bloom"); continue; }
    s.stats.blocks++;
    const row = visible(block(s, t, blockFor(t, key)), key, seq);
    if (row) { look("found"); return { value: row.value, source: "table", looks, deleted: row.value === null }; }
    s.stats.wasted++; look("miss");
  }
  return { value: null, source: "nowhere", looks, deleted: false };
}

function* rowsOf(s: Store, t: Table, from = ""): Generator<Row> {
  for (let i = blockFor(t, from); i < t.index.length; i++) for (const r of block(s, t, i)) if (r.key >= from) yield r;
}
const before = (a: Row, b: Row) => a.key < b.key || (a.key === b.key && a.seq > b.seq);
/** Walks several sorted sources as if they were one, holding only one row from each. */
export function* merge(sources: Iterator<Row>[]): Generator<Row> {
  const heads = sources.map((it) => ({ it, row: it.next().value as Row | undefined })).filter((h) => h.row);
  while (heads.length) {
    let best = 0;
    for (let i = 1; i < heads.length; i++) if (before(heads[i].row!, heads[best].row!)) best = i;
    yield heads[best].row!;
    heads[best].row = heads[best].it.next().value;
    if (!heads[best].row) heads.splice(best, 1);
  }
}
/** Every live key from `from` up to, but not including, `to`, as of `seq`. */
export function* scan(s: Store, from = "", to = "\uffff", seq = Infinity): Generator<{ key: string; value: string }> {
  const sources = [s.mem.slice(locate(s.mem, from, Infinity)).values(), ...s.tables.filter((t) => t.max >= from && t.min < to).map((t) => rowsOf(s, t, from))];
  let done: string | null = null;
  for (const r of merge(sources)) {
    if (r.key >= to) return;
    if (r.key === done || r.seq > seq) continue;
    done = r.key;
    if (r.value !== null) yield { key: r.key, value: r.value };
  }
}

export function takeSnapshot(s: Store) { s.snapshots.push(s.seq); return s.seq; }
export function releaseSnapshot(s: Store, seq: number) { const i = s.snapshots.indexOf(seq); if (i >= 0) s.snapshots.splice(i, 1); }

/** Drops versions nobody can see: those hidden by a newer one for every open snapshot and for the present. */
export function survivors(rows: Iterable<Row>, snapshots: number[], buried: (key: string, seq: number) => boolean): Row[] {
  const views = [...snapshots, Infinity], out: Row[] = [];
  let group: Row[] = [];
  const close = () => {
    const keep = group.filter((r, i) => views.some((v) => r.seq <= v && (i === 0 || group[i - 1].seq > v)));
    // A delete marker can go only when nothing older is left for it to hide, here or in a deeper table.
    while (keep.length && keep.at(-1)!.value === null && !buried(keep.at(-1)!.key, keep.at(-1)!.seq)) keep.pop();
    out.push(...keep); group = [];
  };
  for (const r of rows) { if (group.length && group[0].key !== r.key) close(); group.push(r); }
  if (group.length) close();
  return out;
}

export const limit = (s: Store, level: number) => s.opts.level1 * FANOUT ** (level - 1);
/** Chooses what to merge next, or null when the tree is in shape. */
export function plan(s: Store): { inputs: Table[]; to: number } | null {
  const at = (l: number) => s.tables.filter((t) => t.level === l), deepest = Math.max(0, ...s.tables.map((t) => t.level));
  if (s.opts.strategy === "tiered") {
    for (let l = 0; l <= deepest; l++) if (at(l).length >= FANOUT) return { inputs: at(l), to: l + 1 };
    return null;
  }
  for (let l = 0; l <= deepest; l++) {
    const here = at(l); if (l === 0 ? here.length < FANOUT : here.reduce((n, t) => n + t.bytes, 0) <= limit(s, l)) continue;
    // Level 0 files overlap, so they move together. Deeper levels move one file at a time, taking turns through the key range.
    const byKey = here.toSorted((a, b) => (a.min < b.min ? -1 : 1)), picked = l === 0 ? here : [byKey.find((t) => t.min > (s.cursor[l] ?? "")) ?? byKey[0]];
    const min = picked.reduce((m, t) => (t.min < m ? t.min : m), picked[0].min), max = picked.reduce((m, t) => (t.max > m ? t.max : m), "");
    return { inputs: [...picked, ...at(l + 1).filter((t) => t.max >= min && t.min <= max)], to: l + 1 };
  }
  return null;
}
/** Does one merge. Returns false when there is nothing to do. */
export function compact(s: Store): boolean {
  const job = plan(s); if (!job) return false;
  const { inputs, to } = job, rest = s.tables.filter((t) => !inputs.includes(t)), from = inputs[0].level;
  const buried = (key: string, seq: number) => rest.some((t) => t.minSeq < seq && t.min <= key && t.max >= key);
  const rows = survivors(merge(inputs.map((t) => rowsOf(s, t))), s.snapshots, buried), outputs: Table[] = [];
  for (let i = 0, size = 0, start = 0; i < rows.length; i++) {
    size += rows[i].key.length + (rows[i].value?.length ?? 0) + 9;
    const last = i === rows.length - 1, full = s.opts.strategy === "levelled" && size >= s.opts.table && rows[i + 1]?.key !== rows[i].key;
    if (last || full) { outputs.push(writeTable(s, rows.slice(start, i + 1), to)); start = i + 1; size = 0; }
  }
  // Writes still in memory are not in these tables, so the manifest must not claim them.
  commit(s, order([...rest, ...outputs]), s.wal, s.flushed);
  s.cursor[from] = inputs[0].max;
  s.last = { kind: "compact", from, to, inputs: inputs.map((t) => t.id), outputs: outputs.map((t) => t.id), dropped: inputs.reduce((n, t) => n + t.count, 0) - rows.length };
  for (const t of inputs) remove(s.disk, tableName(t.id));
  return true;
}
export function settle(s: Store) { while (compact(s)); }

/** Bytes written per byte the user wrote, blocks read per lookup, and bytes stored per byte still live. */
export function amplification(s: Store) {
  // Counting live data reads the tables, so the disk's read counters are put back afterwards.
  const { read: r, reads } = s.disk; let live = 0;
  for (const { key, value } of scan(s)) live += key.length + value.length;
  s.disk.read = r; s.disk.reads = reads;
  return { write: s.stats.user ? s.disk.written / s.stats.user : 0, read: s.stats.gets ? s.stats.blocks / s.stats.gets : 0, space: live ? used(s.disk) / live : 0 };
}
