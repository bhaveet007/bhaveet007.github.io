"use client";
import { useMemo, useState } from "react";
import { Note, Slider, Stat } from "@/components/ui";
import { windows } from "./shared-arrays-and-strings.ts";
import { Field, Frame, Stepper } from "./shared-problem-solving.tsx";
export default function Demo() {
  const [text, setText] = useState("ABACCCABDDDACCB"), [k, setK] = useState(2), [at, setAt] = useState(8);
  // Splitting by code point keeps characters outside the basic plane whole.
  const chars = useMemo(() => Array.from(text), [text]), steps = useMemo(() => windows(chars, k), [chars, k]);
  const step = Math.max(0, Math.min(at, steps.length - 1)), s = steps[step], n = chars.length, over = !!s && s.counts.length > k;
  return (
    <Frame title="Longest stretch with a limited number of different characters" foot="A real sliding window runs on whatever you type. Characters are split by code point.">
      <div className="grid items-end gap-x-8 gap-y-3 sm:grid-cols-2"><Field label="Text (up to 24 characters)" value={text} max={24} onChange={setText} /><Slider label="Different characters allowed" value={k} min={1} max={5} onChange={setK} /></div>
      {!s ? <Note>Type at least one character to start.</Note> : <>
        <Stepper step={step} last={steps.length - 1} onStep={setAt} />
        <ol className="flex flex-wrap gap-x-1 gap-y-5 pt-4" aria-label="Text with the current window">{chars.map((c, i) => { const inside = i >= s.l && i <= s.r, best = i >= s.best[0] && i < s.best[1]; return (
          <li key={i} className="relative w-9 text-center"><span aria-hidden className="absolute -top-5 left-0 w-full text-[11px] text-soft">{i === s.l && i === s.r ? "L R" : i === s.l ? "L" : i === s.r ? "R" : ""}</span>
            <span className={`grid h-10 place-items-center rounded-md border font-mono ${inside ? (over ? "border-warn bg-warn/15" : "border-accent bg-accent/15") : "border-line text-soft"}`}>{c === " " ? "␣" : c}</span><span aria-hidden className={`mt-1 block h-1 rounded ${best ? "bg-good" : ""}`} /><span className="sr-only">{inside ? "in window" : ""}{best ? " in best" : ""}</span></li>); })}</ol>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4"><Note tone={over ? "border-warn" : "border-accent"}>{s.move === "grow" ? `The right edge took in ${chars[s.r]}.` : `The left edge let go of ${chars[s.l - 1]}.`} {over ? `Now ${s.counts.length} different characters are inside, one too many, so the left edge must move next.` : `The window holds ${s.counts.length} different, which is allowed.`}</Note>
            <div><h3 className="label">Counts inside the window</h3><ul className="mt-2 flex flex-wrap gap-2">{s.counts.map(([c, x]) => <li key={c} className="rounded-md border border-line bg-bg px-3 py-1 font-mono text-sm">{c === " " ? "␣" : c}: {x}</li>)}</ul></div></div>
          <dl className="grid grid-cols-2 content-start gap-4"><Stat label="Best so far" value={<span className="break-all font-mono text-good">{chars.slice(...s.best).join("")}</span>} /><Stat label="Best length" value={s.best[1] - s.best[0]} /><Stat label="Edge moves" value={`${step + 1} (limit ${2 * n})`} /><Stat label="All stretches" value={(n * (n + 1)) / 2} /></dl>
        </div>
        <p className="text-sm text-soft">Both edges only move right, so the work is at most twice the text length. Checking every stretch grows with its square. The green line marks the best stretch.</p></>}
    </Frame>
  );
}
