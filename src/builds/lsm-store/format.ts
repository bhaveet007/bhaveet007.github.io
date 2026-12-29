/** Byte layouts. Every stored piece carries a checksum, so half-written data is recognised and not trusted. */
export type Row = { key: string; seq: number; /** Null marks a delete. */ value: string | null };
export type IndexEntry = { key: string; at: number; length: number };
export type Table = { id: number; level: number; min: string; max: string; count: number; bytes: number; minSeq: number; index: IndexEntry[]; bloom: Uint8Array };

const text = new TextEncoder(), untext = new TextDecoder();
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export function crc32(b: Uint8Array) { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; }

export class Writer {
  out: number[] = [];
  u8(n: number) { this.out.push(n & 255); return this; }
  u16(n: number) { return this.u8(n).u8(n >>> 8); }
  u32(n: number) { return this.u16(n).u16(n >>> 16); }
  raw(b: Uint8Array) { for (const x of b) this.out.push(x); return this; }
  str(s: string) { const b = text.encode(s); return this.u16(b.length).raw(b); }
  row(r: Row) { this.str(r.key).u32(r.seq).u8(r.value === null ? 1 : 0); return r.value === null ? this : this.str(r.value); }
  bytes() { return Uint8Array.from(this.out); }
}
export class Reader {
  at = 0; b: Uint8Array;
  constructor(b: Uint8Array) { this.b = b; }
  u8() { return this.b[this.at++]; }
  u16() { return this.u8() | (this.u8() << 8); }
  u32() { return (this.u16() | (this.u16() << 16)) >>> 0; }
  raw(n: number) { return this.b.subarray(this.at, (this.at += n)); }
  str() { return untext.decode(this.raw(this.u16())); }
  row(): Row { const key = this.str(), seq = this.u32(), dead = this.u8() === 1; return { key, seq, value: dead ? null : this.str() }; }
  get more() { return this.at < this.b.length; }
}
/** checksum, length, body */
export const seal = (body: Uint8Array) => new Writer().u32(crc32(body)).u32(body.length).raw(body).bytes();
/** Returns null for anything torn or damaged. An empty body is refused too, because a run of zero bytes would otherwise look valid. */
export function unseal(b: Uint8Array): { body: Uint8Array; size: number } | null {
  if (b.length < 8) return null;
  const r = new Reader(b), crc = r.u32(), length = r.u32(), body = r.raw(length);
  return length > 0 && body.length === length && crc32(body) === crc ? { body, size: 8 + length } : null;
}

/** Two independent hashes are enough to imitate any number of them. */
function hashes(key: string): [number, number] {
  let a = 0x811c9dc5, b = 0x9747b28c;
  for (let i = 0; i < key.length; i++) { a = Math.imul(a ^ key.charCodeAt(i), 0x01000193); b = Math.imul(b ^ key.charCodeAt(i), 0x5bd1e995); b ^= b >>> 15; }
  a ^= a >>> 16; a = Math.imul(a, 0x85ebca6b); a ^= a >>> 13;
  return [a >>> 0, (b | 1) >>> 0];
}
/** 10 bits a key and 7 probes gives about one wrong "maybe" in 120. A "no" is always right. */
const BITS = 10, PROBES = 7;
export function bloomOf(keys: string[]) {
  const bits = new Uint8Array(Math.ceil((keys.length * BITS) / 8)), size = bits.length * 8;
  for (const k of keys) { const [a, b] = hashes(k); for (let i = 0; i < PROBES; i++) { const at = (a + i * b) % size; bits[at >> 3] |= 1 << (at & 7); } }
  return bits;
}
export function mayContain(bits: Uint8Array, key: string) {
  const [a, b] = hashes(key), size = bits.length * 8;
  for (let i = 0; i < PROBES; i++) { const at = (a + i * b) % size; if (!(bits[at >> 3] & (1 << (at & 7)))) return false; }
  return true;
}

const BLOCK = 256;
/** Lays rows out as checksummed blocks, then the index and Bloom filter, then a fixed-size footer that finds them. */
export function encodeTable(rows: Row[]): { file: Uint8Array; tail: Omit<Table, "id" | "level"> } {
  const file = new Writer(), index: IndexEntry[] = [], keys: string[] = [];
  let block = new Writer(), first = rows[0].key;
  const close = () => { const b = seal(block.bytes()); index.push({ key: first, at: file.out.length, length: b.length }); file.raw(b); block = new Writer(); };
  for (const r of rows) {
    const fresh = r.key !== keys.at(-1);
    // All versions of a key stay in one block, so a lookup never needs a second one.
    if (fresh && block.out.length >= BLOCK) { close(); first = r.key; }
    if (fresh) keys.push(r.key);
    block.row(r);
  }
  close();
  const bloom = bloomOf(keys), max = keys.at(-1)!, minSeq = rows.reduce((m, r) => Math.min(m, r.seq), Infinity), at = file.out.length, meta = new Writer().str(max).u32(rows.length).u32(minSeq).u16(index.length);
  for (const e of index) meta.str(e.key).u32(e.at).u32(e.length);
  file.raw(seal(meta.raw(bloom).bytes())).u32(at);
  return { file: file.bytes(), tail: { min: rows[0].key, max, count: rows.length, bytes: file.out.length, minSeq, index, bloom } };
}
export function decodeTail(id: number, level: number, file: Uint8Array): Table {
  const at = new Reader(file.subarray(-4)).u32(), body = unseal(file.subarray(at))?.body;
  if (!body) throw new Error(`table ${id} is damaged`);
  const r = new Reader(body), max = r.str(), count = r.u32(), minSeq = r.u32(), index = Array.from({ length: r.u16() }, () => ({ key: r.str(), at: r.u32(), length: r.u32() }));
  return { id, level, min: index[0].key, max, count, bytes: file.length, minSeq, index, bloom: r.raw(Infinity).slice() };
}
