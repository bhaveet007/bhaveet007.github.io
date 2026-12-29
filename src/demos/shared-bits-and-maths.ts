export type Op = "add" | "sub" | "and" | "or" | "xor" | "not" | "shl" | "sar" | "shr";
/** All values are 8 bits held in 0..255. The sign is only a way of reading them. */
export const signed = (x: number) => (x & 128 ? x - 256 : x);
export const bits = (x: number) => Array.from({ length: 8 }, (_, i) => (x >> (7 - i)) & 1);
export const popcount = (x: number) => { let n = 0; for (; x; x &= x - 1) n++; return n; };
/** `carry` means the unsigned answer did not fit and `overflow` means the signed answer did not. */
export function apply(op: Op, a: number, b: number) {
  const s = b & 7;
  const full = { add: a + b, sub: a - b, and: a & b, or: a | b, xor: a ^ b, not: ~a, shl: a << s, sar: signed(a) >> s, shr: a >> s }[op];
  const result = full & 255, maths = op === "add" || op === "sub";
  const exact = op === "add" ? signed(a) + signed(b) : signed(a) - signed(b);
  return { result, carry: maths && (full > 255 || full < 0), overflow: maths && exact !== signed(result), exact };
}
