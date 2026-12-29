"use client";
import { useMemo, useState } from "react";
import { Choice, Note, Slider } from "@/components/ui";
import { Bar, Frame } from "./shared-problem-solving.tsx";
import { makeInput, race, type Shape } from "./shared-sorting-and-searching.ts";
const SHAPES: { id: Shape; label: string; why: string }[] = [
  { id: "random", label: "Random", why: "With no order to use, insertion sort pays the full quadratic price and the n log n methods are close together." },
  { id: "nearly", label: "Nearly sorted", why: "Insertion sort barely moves anything. Quick sort with the first item as pivot splits off one item at a time and collapses." },
  { id: "reversed", label: "Reversed", why: "Every pair is out of order, which is the worst case for insertion sort and for a first-item pivot alike." },
  { id: "repeats", label: "Few distinct values", why: "Three-way partitioning finishes all copies of the pivot in one pass, so it needs very few comparisons." },
];
const show = (n: number) => n.toLocaleString("en-GB");
export default function Demo() {
  const [shape, setShape] = useState<Shape>("nearly"), [n, setN] = useState(200), [by, setBy] = useState<"compares" | "writes">("compares");
  const input = useMemo(() => makeInput(shape, n), [shape, n]), rows = useMemo(() => race(input), [input]), max = Math.max(...rows.map((r) => r[by])), low = Math.min(...rows.map((r) => r[by])), every = Math.ceil(n / 80);
  return (
    <Frame title="The same five sorts on different kinds of input" foot="All five sorts run in your browser and are checked against the expected order by tests. Counts are shown instead of milliseconds because timings here would mostly measure your device.">
      <Choice label="Shape of the input" value={shape} options={SHAPES} onChange={setShape} />
      <Slider label="Items" value={n} min={20} max={400} step={20} onChange={setN} />
      <div><h3 className="label">The input, left to right{every > 1 ? ` (every ${every === 2 ? "2nd" : every === 3 ? "3rd" : `${every}th`} item)` : ""}</h3><div role="img" aria-label={SHAPES.find((s) => s.id === shape)!.label + " input"} className="mt-2 flex h-20 items-end gap-px">{input.filter((_, i) => i % every === 0).map((x, i) => <span key={i} className="min-w-0 flex-1 bg-data" style={{ height: `${Math.max(2, (100 * x) / n)}%` }} />)}</div></div>
      <Choice label="What to count" value={by} options={[{ id: "compares", label: "Comparisons" }, { id: "writes", label: "Array writes" }]} onChange={setBy} />
      <div className="space-y-4">{rows.map((r) => <Bar key={r.name} label={r.name} value={r[by]} max={max} text={`${show(r[by])}${r[by] === low ? ", fewest" : ""}`} />)}</div>
      <Note>{SHAPES.find((s) => s.id === shape)!.why}</Note>
    </Frame>
  );
}
