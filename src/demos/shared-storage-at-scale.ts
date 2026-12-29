// Reed-Solomon over GF(256). The first k shards are the data itself; the rest are parity.
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = x & 128 ? (x << 1) ^ 0x11d : x << 1;
}
export const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
export const inv = (a: number) => EXP[255 - LOG[a]];

/** Row `r` of the encoding matrix. Cauchy parity rows keep every choice of k rows invertible. */
export const row = (r: number, k: number) => Array.from({ length: k }, (_, c) => (r < k ? +(r === c) : inv(r ^ c)));

const apply = (matrix: number[][], shards: Uint8Array[]) =>
  matrix.map((m) => shards[0].map((_, at) => m.reduce((sum, v, i) => sum ^ mul(v, shards[i][at]), 0)));

export function encode(data: Uint8Array, k: number, m: number): Uint8Array[] {
  const size = Math.max(1, Math.ceil(data.length / k));
  const parts = Array.from({ length: k }, (_, i) => { const p = new Uint8Array(size); p.set(data.subarray(i * size, (i + 1) * size)); return p; });
  return [...parts, ...apply(Array.from({ length: m }, (_, i) => row(k + i, k)), parts)];
}

/** Gauss-Jordan elimination, where adding and subtracting are both XOR. */
export function invert(matrix: number[][]): number[][] {
  const n = matrix.length, a = matrix.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]);
  for (let c = 0; c < n; c++) {
    const p = a.findIndex((r, i) => i >= c && r[c] !== 0);
    if (p < 0) throw new Error("matrix cannot be inverted");
    [a[c], a[p]] = [a[p], a[c]];
    const s = inv(a[c][c]);
    a[c] = a[c].map((v) => mul(v, s));
    for (let r = 0; r < n; r++) if (r !== c && a[r][c]) { const f = a[r][c]; a[r] = a[r].map((v, i) => v ^ mul(f, a[c][i])); }
  }
  return a.map((r) => r.slice(n));
}

/** Rebuilds the data from any k shards, or returns null when fewer are left. */
export function decode(shards: (Uint8Array | null)[], k: number, length: number): Uint8Array | null {
  const have = shards.flatMap((s, i) => (s ? [{ s, i }] : [])).slice(0, k);
  if (have.length < k) return null;
  const parts = apply(invert(have.map(({ i }) => row(i, k))), have.map(({ s }) => s));
  const out = new Uint8Array(k * parts[0].length);
  parts.forEach((p, i) => out.set(p, i * p.length));
  return out.slice(0, length);
}
