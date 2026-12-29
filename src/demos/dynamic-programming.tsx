"use client";
import { useMemo, useState } from "react";
import { Note, Stat } from "@/components/ui";
import { from, table, walkBack, type Op } from "./shared-dynamic-programming.ts";
import { Field, Frame } from "./shared-problem-solving.tsx";
const SIGN: Record<Op, string> = { keep: "↖", replace: "↖", insert: "←", delete: "↑" }, TONE: Record<Op, string> = { keep: "border-line", replace: "border-warn bg-warn/15", insert: "border-good bg-good/15", delete: "border-bad bg-bad/15" };
export default function Demo() {
  const [one, setOne] = useState("payment"), [two, setTwo] = useState("statement"), [cell, setCell] = useState<[number, number] | null>(null);
  const a = useMemo(() => Array.from(one), [one]), b = useMemo(() => Array.from(two), [two]), t = useMemo(() => table(a, b), [a, b]);
  const [i, j] = cell ?? [a.length, b.length], path = walkBack(t, a, b, i, j), on = new Set(["0,0", ...path.map((m) => `${m.i},${m.j}`)]), op = i || j ? from(t, a, b, i, j) : null;
  const start = `${a.slice(0, i).join("") || "nothing"}`, goal = `${b.slice(0, j).join("") || "nothing"}`;
  const why = !op ? "Turning nothing into nothing takes no edits." : op === "keep" ? `Both end in ${a[i - 1]}, so the answer is copied from the diagonal: ${t[i][j]}.` : !i || !j ? `One side is empty, so every character counts as one edit: ${t[i][j]}.` : `The last characters differ (${a[i - 1]} and ${b[j - 1]}). The cheapest of replace ${t[i - 1][j - 1]}, insert ${t[i][j - 1]} and delete ${t[i - 1][j]}, plus one, is ${t[i][j]}.`;
  const change = (set: (v: string) => void) => (v: string) => { set(v); setCell(null); };
  return (
    <Frame title="Fewest edits that turn one word into another" foot="The whole table is computed in your browser as you type. An edit inserts, deletes or replaces one character.">
      <div className="grid grid-cols-2 gap-4"><Field label="From" value={one} max={10} onChange={change(setOne)} /><Field label="To" value={two} max={10} onChange={change(setTwo)} /></div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,34rem)_1fr]">
        <div><div role="group" aria-label="Table of edit distances" className="grid gap-[2px] text-center font-mono text-sm" style={{ gridTemplateColumns: `repeat(${b.length + 2}, minmax(0, 1fr))` }}>
          <span /><span />{b.map((c, y) => <span key={y} aria-hidden className={y < j ? "font-bold" : "text-soft"}>{c}</span>)}
          {t.flatMap((row, x) => [<span key={`h${x}`} aria-hidden className={`grid place-items-center ${x && x <= i ? "font-bold" : "text-soft"}`}>{x ? a[x - 1] : ""}</span>, ...row.map((v, y) => { const here = x === i && y === j, route = on.has(`${x},${y}`); return <button key={`${x},${y}`} type="button" aria-pressed={here} aria-label={`First ${x} letters to first ${y}: ${v} edits${route ? ", on the path" : ""}`} onClick={() => setCell([x, y])} className={`relative grid aspect-square place-items-center rounded-[3px] border hover:border-accent ${here ? "border-accent bg-accent font-bold text-bg" : route ? "border-accent bg-accent/20 font-bold" : "border-line text-soft"}`}>{v}{route && (x || y) ? <span aria-hidden className="absolute left-0.5 top-0 hidden text-[10px] leading-3 sm:block">{SIGN[from(t, a, b, x, y)]}</span> : null}</button>; })])}</div>
          <p className="mt-2 text-sm text-soft">Select any cell to see where its number came from. Highlighted cells are the route back to the start.</p></div>
        <div className="space-y-5"><dl><Stat label={`From ${start} to ${goal}`} value={`${t[i][j]} edit${t[i][j] === 1 ? "" : "s"}`} /></dl><Note>{why}</Note>
          <div><h3 className="label">Edits rebuilt from the path</h3><ol className="mt-2 flex flex-wrap gap-1.5">{path.map((m, n) => <li key={n} className={`rounded-md border px-2 py-1 text-center font-mono text-sm ${TONE[m.op]}`}>{m.op === "insert" ? b[m.j - 1] : m.op === "replace" ? `${a[m.i - 1]}→${b[m.j - 1]}` : a[m.i - 1]}<span className="block font-sans text-[11px] text-soft">{m.op}</span></li>)}</ol></div>
          <p className="text-sm text-soft">The table has {(a.length + 1) * (b.length + 1)} cells, each filled once. Trying every sequence of edits would repeat the same smaller words many times over.</p></div>
      </div>
    </Frame>
  );
}
