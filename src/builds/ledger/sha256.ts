// The browser's own SHA-256 is async, and a ledger commit must be one uninterrupted step, so this one is synchronous.
const K: number[] = [], H0: number[] = [];
for (let n = 2; K.length < 64; n++) {
  let prime = true;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
  if (!prime) continue;
  if (H0.length < 8) H0.push((Math.sqrt(n) * 2 ** 32) | 0);
  K.push((Math.cbrt(n) * 2 ** 32) | 0);
}
const rotate = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function digest(input: Uint8Array): Uint8Array {
  const size = ((input.length + 8) >> 6) * 64 + 64, bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
  bytes.set(input); bytes[input.length] = 0x80;
  view.setUint32(size - 8, Math.floor((input.length * 8) / 2 ** 32)); view.setUint32(size - 4, input.length * 8);
  const h = [...H0], w = new Int32Array(64);
  for (let block = 0; block < size; block += 64) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) { w[i] = view.getInt32(block + i * 4); continue; }
      const a = w[i - 15], b = w[i - 2];
      w[i] = w[i - 16] + w[i - 7] + (rotate(a, 7) ^ rotate(a, 18) ^ (a >>> 3)) + (rotate(b, 17) ^ rotate(b, 19) ^ (b >>> 10));
    }
    let [a, b, c, d, e, f, g, j] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (j + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      j = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, j].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  const out = new DataView(new ArrayBuffer(32));
  h.forEach((v, i) => out.setInt32(i * 4, v));
  return new Uint8Array(out.buffer);
}
const utf8 = (s: string) => new TextEncoder().encode(s);
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export const sha256 = (text: string) => hex(digest(utf8(text)));

export function hmac(secret: string, message: string): string {
  const raw = utf8(secret), key = new Uint8Array(64);
  key.set(raw.length > 64 ? digest(raw) : raw);
  const join = (pad: number, rest: Uint8Array) => { const b = new Uint8Array(64 + rest.length); b.set(key.map((x) => x ^ pad)); b.set(rest, 64); return b; };
  return hex(digest(join(0x5c, digest(join(0x36, utf8(message))))));
}
