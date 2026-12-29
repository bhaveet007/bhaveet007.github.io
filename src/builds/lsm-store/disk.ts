/**
 * A disk that can lose power. Written bytes sit in a cache until `sync`, and a power cut keeps only part of what was not synced.
 * It counts every byte, so the amplification figures are measured and not estimated.
 */
export type File = { bytes: Uint8Array; synced: number };
export type Disk = {
  files: Record<string, File>; written: number; read: number; reads: number; syncs: number;
  /** Units left before the power goes: one per byte appended, one per other operation. Null means the power stays on. */
  fuse: number | null;
  /** What the disk was asked to do last, so a power cut can say what it interrupted. */
  doing: string;
};
export class PowerCut extends Error {}
export const createDisk = (): Disk => ({ files: {}, written: 0, read: 0, reads: 0, syncs: 0, fuse: null, doing: "" });

function burn(d: Disk, doing: string, units = 1) {
  d.doing = doing;
  if (d.fuse === null) return units;
  const ok = Math.min(units, d.fuse);
  d.fuse -= ok;
  return ok;
}
export function append(d: Disk, name: string, data: Uint8Array) {
  const f = (d.files[name] ??= { bytes: new Uint8Array(), synced: 0 }), ok = burn(d, `writing ${name}`, data.length);
  const bytes = new Uint8Array(f.bytes.length + ok);
  bytes.set(f.bytes); bytes.set(data.subarray(0, ok), f.bytes.length);
  f.bytes = bytes; d.written += ok;
  if (ok < data.length) throw new PowerCut();
}
const step = (d: Disk, doing: string) => { if (!burn(d, doing)) throw new PowerCut(); };
export function sync(d: Disk, name: string) { step(d, `syncing ${name}`); d.syncs++; d.files[name].synced = d.files[name].bytes.length; }
/** Atomic, as file systems promise: after a power cut the name points to the old file or the new one. */
export function rename(d: Disk, from: string, to: string) { step(d, `renaming ${from}`); d.files[to] = d.files[from]; delete d.files[from]; }
export function remove(d: Disk, name: string) { step(d, `deleting ${name}`); delete d.files[name]; }
export function truncate(d: Disk, name: string, length: number) { step(d, `trimming ${name}`); const f = d.files[name]; f.bytes = f.bytes.slice(0, length); f.synced = Math.min(f.synced, length); }
export function read(d: Disk, name: string, from = 0, length = Infinity) {
  const f = d.files[name]; if (!f) throw new Error(`${name} is missing`);
  const out = f.bytes.subarray(from, from + length); d.read += out.length; d.reads++;
  return out;
}
/** Turns the power off and on. Each file keeps its synced bytes and a random part of the rest, cut at any byte. */
export function powerCut(d: Disk, rand: () => number): { torn: number } {
  let torn = 0;
  for (const f of Object.values(d.files)) {
    const keep = f.synced + Math.floor(rand() * (f.bytes.length - f.synced + 1));
    torn += f.bytes.length - keep; f.bytes = f.bytes.slice(0, keep); f.synced = keep;
  }
  d.fuse = null;
  return { torn };
}
export const used = (d: Disk) => Object.values(d.files).reduce((n, f) => n + f.bytes.length, 0);
