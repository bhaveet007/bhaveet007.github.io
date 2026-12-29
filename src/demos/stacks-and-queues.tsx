"use client";
import { useMemo, useState } from "react";
import { Note, Slider, Stat } from "@/components/ui";
import { rng } from "./shared-problem-solving.ts";
import { Frame, Stepper } from "./shared-problem-solving.tsx";
import { rescanReads, slidingMax } from "./shared-stacks-and-queues.ts";
const make = (seed: number) => { const r = rng(seed); return Array.from({ length: 16 }, () => 5 + Math.floor(r() * 90)); };
export default function Demo() {
  const [seed, setSeed] = useState(3), [k, setK] = useState(5), [at, setAt] = useState(8);
  const nums = useMemo(() => make(seed), [seed]), run = useMemo(() => slidingMax(nums, k), [nums, k]), s = run.steps[at], start = Math.max(0, at - k + 1);
  const list = (a: number[]) => a.map((i) => nums[i]).join(", ");
  return (
    <Frame title="Highest value in a sliding window" foot="The numbers are generated in your browser, and the operation counts come from the run you are watching.">
      <div className="flex flex-wrap items-end gap-4"><div className="min-w-56 flex-1"><Slider label="Window size" value={k} min={2} max={8} onChange={setK} /></div><button type="button" className="btn" onClick={() => setSeed(seed + 1)}>New numbers</button></div>
      <Stepper step={at} last={nums.length - 1} onStep={setAt} />
      <ol className="flex h-44 items-end gap-1" aria-label="Values">{nums.map((x, i) => { const inside = i >= start && i <= at, kept = s.deque.includes(i), top = s.deque[0] === i; return (
        <li key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center text-[11px] tabular-nums sm:text-sm"><span className={inside ? "" : "text-soft"}>{x}</span><span aria-hidden className={`mt-1 rounded-t border ${top ? "border-good bg-good" : kept ? "border-accent bg-accent" : inside ? "border-soft bg-transparent" : "border-line bg-raised"}`} style={{ height: `${x * 1.25}px` }} /><span aria-hidden className={`mt-1 h-1 ${inside ? "bg-ink" : ""}`} /><span className="sr-only">{top ? "maximum" : kept ? "in the deque" : inside ? "in the window, discarded" : "outside the window"}</span></li>); })}</ol>
      <p className="text-sm text-soft">The line underneath is the window. Solid bars are in the deque, outlined bars were discarded because a later, larger value outlives them.</p>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4"><div><h3 className="label">Deque, front to back</h3><ol className="mt-2 flex min-h-11 flex-wrap gap-2">{s.deque.map((i, j) => <li key={i} className={`rounded-md border px-3 py-2 font-mono text-sm ${j ? "border-accent bg-accent/15" : "border-good bg-good/15"}`}>{nums[i]}<span className="ml-2 text-xs text-soft">{j ? `at ${i}` : `at ${i}, max`}</span></li>)}</ol></div>
          <Note>{s.expired !== null && `${nums[s.expired]} left the window, so it came off the front. `}{s.popped.length ? `${nums[at]} arrived and pushed out ${list(s.popped)} from the back. ` : `${nums[at]} arrived, and the back of the deque was larger or empty, so nothing was pushed out. `}{s.max === null ? `The first full window needs ${k} values.` : `The maximum is ${s.max}.`}</Note></div>
        <dl className="grid grid-cols-2 content-start gap-4"><Stat label="Deque pushes and pops, whole run" value={run.ops} tone="text-good" /><Stat label="Reads if every window is rescanned" value={rescanReads(nums.length, k)} /></dl>
      </div>
      <p className="text-sm text-soft">Each value goes in once and out at most once, so the deque never needs more than {2 * nums.length} operations here, whatever the window size.</p>
    </Frame>
  );
}
