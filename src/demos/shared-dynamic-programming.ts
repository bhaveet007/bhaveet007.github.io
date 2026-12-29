export type Op = "keep" | "replace" | "insert" | "delete";
export type Move = { i: number; j: number; op: Op };
/** cell[i][j] is the fewest edits that turn the first i characters of a into the first j of b. */
export function table(a: string[], b: string[]): number[][] {
  const t = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i || j));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) t[i][j] = a[i - 1] === b[j - 1] ? t[i - 1][j - 1] : 1 + Math.min(t[i - 1][j - 1], t[i][j - 1], t[i - 1][j]);
  return t;
}
/** Which choice produced this cell. Ties go to the diagonal, then to insert. */
export function from(t: number[][], a: string[], b: string[], i: number, j: number): Op {
  if (i && j && a[i - 1] === b[j - 1]) return "keep";
  if (i && j && t[i][j] === t[i - 1][j - 1] + 1) return "replace";
  return j && t[i][j] === t[i][j - 1] + 1 ? "insert" : "delete";
}
export function walkBack(t: number[][], a: string[], b: string[], i = a.length, j = b.length): Move[] {
  const out: Move[] = [];
  while (i || j) { const op = from(t, a, b, i, j); out.unshift({ i, j, op }); if (op !== "insert") i--; if (op !== "delete") j--; }
  return out;
}
