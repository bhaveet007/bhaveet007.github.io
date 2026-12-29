"use client";
import { useMemo, useState } from "react";
import { Choice, Note, Stat } from "@/components/ui";
import { add, median, type Halves } from "./shared-heaps.ts";
import { rng } from "./shared-problem-solving.ts";
import { Frame, Stepper } from "./shared-problem-solving.tsx";
type Kind = "mixed" | "rising" | "spike";
const LEN = 22;
const make = (kind: Kind) => { const r = rng(12); return Array.from({ length: LEN }, (_, i) => (kind === "rising" ? 4 * i + 5 : kind === "spike" && i % 5 === 4 ? 900 + Math.floor(r() * 99) : 10 + Math.floor(r() * 80))); };
/** Draws the array as the tree it stands for: item i sits above items 2i + 1 and 2i + 2. */
function HeapTree({ items, name }: { items: number[]; name: string }) {
  const depth = Math.max(1, Math.ceil(Math.log2(items.length + 1))), spot = (i: number) => { const d = Math.floor(Math.log2(i + 1)), wide = 2 ** d; return { x: (100 * (i + 1 - wide + 0.5)) / wide, y: 20 + d * 52 }; }, h = depth * 52 - 8;
  return (
    <div className="well min-w-0"><h3 className="font-medium">{name}</h3>
      <div className="relative mt-2" style={{ height: h }}><svg aria-hidden className="absolute inset-0 h-full w-full" viewBox={`0 0 100 ${h}`} preserveAspectRatio="none">{items.slice(1).map((_, j) => { const a = spot(j + 1), b = spot(j >> 1); return <line key={j} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-line)" strokeWidth="2" vectorEffect="non-scaling-stroke" />; })}</svg>
        {items.map((x, i) => { const p = spot(i); return <span key={i} aria-hidden className={`absolute grid h-8 min-w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border px-1 font-mono text-xs ${i ? "border-line bg-raised" : "border-good bg-panel font-bold"}`} style={{ left: `${p.x}%`, top: p.y }}>{x}</span>; })}</div>
      <p className="mt-2 break-words font-mono text-xs text-soft"><span className="font-sans">As an array: </span>[{items.join(", ")}]</p></div>
  );
}
export default function Demo() {
  const [kind, setKind] = useState<Kind>("mixed"), [at, setAt] = useState(10);
  const nums = useMemo(() => make(kind), [kind]), states = useMemo(() => { let s: Halves = { low: [], high: [], note: "" }; return nums.map((x) => (s = add(s, x))); }, [nums]);
  const s = states[at], seen = nums.slice(0, at + 1), mean = seen.reduce((a, b) => a + b, 0) / seen.length;
  return (
    <Frame title="The median of a stream, held between two heaps" foot="Both heaps are real and update in your browser. The stream is generated, as if it were response times in milliseconds.">
      <Choice label="Kind of stream" value={kind} options={[{ id: "mixed", label: "Mixed values" }, { id: "rising", label: "Always rising" }, { id: "spike", label: "With slow outliers" }]} onChange={setKind} />
      <Stepper step={at} last={LEN - 1} ms={1000} onStep={setAt} />
      <ol className="flex flex-wrap gap-1.5 font-mono text-sm" aria-label="Stream">{nums.map((x, i) => <li key={i} className={`rounded border px-2 py-1 ${i === at ? "border-accent bg-accent/15" : i < at ? "border-line" : "border-dashed border-line text-soft"}`}>{x}{i === at && <span className="sr-only"> just arrived</span>}</li>)}</ol>
      <Note>{s.note}</Note>
      <div className="grid gap-4 md:grid-cols-2"><HeapTree items={s.low} name={`Lower half, largest on top (${s.low.length})`} /><HeapTree items={s.high} name={`Upper half, smallest on top (${s.high.length})`} /></div>
      <dl className="grid grid-cols-2 gap-6 sm:grid-cols-3"><Stat label="Median, read from the tops" value={median(s)} tone="text-good" /><Stat label="Mean of the same values" value={mean.toFixed(1)} /><Stat label="Values so far" value={at + 1} /></dl>
      <p className="text-sm text-soft">Adding a value changes one path in each heap, so the cost grows with the logarithm of the stream length. Nothing is sorted. Try the outliers to see the mean drift while the median holds.</p>
    </Frame>
  );
}
