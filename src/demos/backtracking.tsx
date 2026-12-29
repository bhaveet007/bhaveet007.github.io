"use client";
import { useMemo, useState } from "react";
import { Choice, Note, Slider, Stat } from "@/components/ui";
import { solve, trace } from "./shared-backtracking.ts";
import { Bar, Frame, Stepper } from "./shared-problem-solving.tsx";
const show = (n: number) => n.toLocaleString("en-GB");
export default function Demo() {
  const [n, setN] = useState(6), [view, setView] = useState<"search" | "all">("search"), [at, setAt] = useState(12), [pick, setPick] = useState(0);
  const steps = useMemo(() => trace(n), [n]), cut = useMemo(() => solve(n, true), [n]), full = useMemo(() => solve(n, false), [n]);
  const step = Math.min(at, steps.length - 1), s = steps[step], which = pick % cut.solutions.length, cols = view === "search" ? s.cols : cut.solutions[which], blocked = view === "search" && s.kind === "blocked";
  const text = { place: `Row ${s.row + 1}: column ${s.col + 1} is safe, so a queen goes there.`, blocked: `Row ${s.row + 1}: column ${s.col + 1} is attacked by the queen in row ${s.hit + 1}. Everything below this choice is skipped.`, back: `No column worked further down, so the queen in row ${s.row + 1} is lifted from column ${s.col + 1}.`, solved: `All ${n} queens are placed and none attacks another.` }[s.kind];
  return (
    <Frame title="Place queens so that none attacks another" foot="Both searches run to the end in your browser and find every solution. The counts are queens placed along the way.">
      <div className="flex flex-wrap items-end justify-between gap-4"><Choice label="View" value={view} options={[{ id: "search", label: "Watch the search" }, { id: "all", label: `Browse ${cut.solutions.length} solutions` }]} onChange={setView} /><div className="w-full sm:w-64"><Slider label="Board size and queens" value={n} min={4} max={8} onChange={(v) => { setN(v); setPick(0); }} /></div></div>
      {view === "search" ? <Stepper step={step} last={steps.length - 1} ms={350} onStep={setAt} /> : <button type="button" className="btn btn-main" onClick={() => setPick(which + 1)}>Next solution</button>}
      <div className="grid gap-6 md:grid-cols-[minmax(0,22rem)_1fr]">
        <div role="img" aria-label={`Board with queens in columns ${cols.map((c) => c + 1).join(", ") || "none yet"}`} className="grid overflow-hidden rounded-lg border border-line" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>{Array.from({ length: n * n }, (_, i) => { const r = Math.floor(i / n), c = i % n, queen = cols[r] === c, tried = blocked && r === s.row && c === s.col, by = blocked && r === s.hit && queen; return <span key={i} className={`grid aspect-square place-items-center text-2xl ${tried ? "bg-bad/30" : by ? "bg-warn/30" : (r + c) % 2 ? "bg-raised" : "bg-bg"}`}>{queen ? "♛" : tried ? "×" : ""}</span>; })}</div>
        <div className="space-y-5">
          <Note tone={blocked ? "border-bad" : view === "all" || s.kind === "solved" ? "border-good" : "border-accent"}>{view === "search" ? text : `Solution ${which + 1} of ${cut.solutions.length}, with queens in columns ${cols.map((c) => c + 1).join(", ")}.`}</Note>
          <dl className="grid grid-cols-2 gap-4"><Stat label="Placed with pruning" value={show(cut.placed)} tone="text-good" /><Stat label="Placed without" value={show(full.placed)} /></dl>
          <p className="text-sm text-soft">Without pruning, queens get separate rows and columns, but diagonals are checked only on a full board. That is {(full.placed / cut.placed).toFixed(1)} times the work for the same {cut.solutions.length} solutions.</p>
        </div>
      </div>
      <div><h3 className="font-medium">Queens placed in each row</h3><p className="text-sm text-soft">Pruning thins out the deep rows, where nearly all of the work would be.</p><div className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">{([["With pruning", cut, "bg-good"], ["Without pruning", full, "bg-soft"]] as const).map(([name, r, tone]) => <div key={name} className="space-y-2"><h4 className="label">{name}</h4>{r.perRow.map((v, i) => <Bar key={i} label={`Row ${i + 1}`} value={v} max={Math.max(...full.perRow)} tone={tone} />)}</div>)}</div></div>
    </Frame>
  );
}
