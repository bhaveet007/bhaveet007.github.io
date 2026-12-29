const clash = (cols: number[], row: number, col: number) => cols.findIndex((c, r) => r < row && (c === col || Math.abs(c - col) === row - r));
export type Search = { perRow: number[]; placed: number; solutions: number[][] };
/** Without pruning, queens still get their own row and column, but diagonals are only checked on a full board. */
export function solve(n: number, prune: boolean): Search {
  const perRow = Array<number>(n).fill(0), cols: number[] = [], solutions: number[][] = [];
  const go = (row: number) => {
    if (row === n) { if (prune || cols.every((c, r) => clash(cols, r, c) < 0)) solutions.push([...cols]); return; }
    for (let c = 0; c < n; c++) { if (cols.includes(c) || (prune && clash(cols, row, c) >= 0)) continue; perRow[row]++; cols.push(c); go(row + 1); cols.pop(); }
  };
  go(0);
  return { perRow, placed: perRow.reduce((a, b) => a + b, 0), solutions };
}
export type Step = { cols: number[]; row: number; col: number; hit: number; kind: "place" | "blocked" | "back" | "solved" };
/** Every move the pruned search makes until it finds its first solution. */
export function trace(n: number): Step[] {
  const cols: number[] = [], steps: Step[] = [];
  const go = (row: number): boolean => {
    if (row === n) { steps.push({ cols: [...cols], row: n - 1, col: cols[n - 1], hit: -1, kind: "solved" }); return true; }
    for (let col = 0; col < n; col++) {
      const hit = clash(cols, row, col);
      if (hit >= 0) { steps.push({ cols: [...cols], row, col, hit, kind: "blocked" }); continue; }
      cols.push(col); steps.push({ cols: [...cols], row, col, hit: -1, kind: "place" });
      if (go(row + 1)) return true;
      cols.pop(); steps.push({ cols: [...cols], row, col, hit: -1, kind: "back" });
    }
    return false;
  };
  go(0); return steps;
}
