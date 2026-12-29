"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { useMemo, useState } from "react";
import { ioTime, PROGRAMS, run } from "@/simulations/event-loop.ts";
import { Choice, Note, Slider, useClock } from "../ui";
const Box = ({ title, hint, items }: { title: string; hint: string; items: string[] }) => (
  <div className="well min-h-32"><h3 className="text-sm font-medium">{title}</h3><p className="text-[13px] text-soft">{hint}</p>
    <ul className="mt-2 flex flex-wrap gap-1.5"><AnimatePresence initial={false}>{items.map((x) => <motion.li key={x} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} className="rounded-md border border-accent/50 bg-accent/15 px-2 py-1 font-mono text-[13px]">{x}</motion.li>)}</AnimatePresence></ul></div>
);
export function EventLoop() {
  const [id, setId] = useState(PROGRAMS[0].id), [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [n, setN] = useState(8);
  const program = PROGRAMS.find((p) => p.id === id)!, frames = useMemo(() => run(program.ops), [program]);
  const f = frames[at], end = at === frames.length - 1;
  const step = () => setAt((a) => { if (a + 1 >= frames.length - 1) setPlaying(false); return Math.min(a + 1, frames.length - 1); });
  const ref = useClock<HTMLDivElement>(playing, 1100, step);
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <Choice label="Program" value={id} options={PROGRAMS} onChange={(v) => { setId(v); setAt(0); setPlaying(false); }} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.35fr]">
        <pre className="well overflow-x-auto font-mono text-[13px] leading-6" tabIndex={0} aria-label="Program source">{program.code.split("\n").map((l, i) => <span key={i} className={`block px-1 ${f.line === i + 1 ? "rounded bg-accent2/25" : ""}`}><span aria-hidden className="mr-3 inline-block w-5 select-none text-right text-soft">{i + 1}</span>{l || " "}</span>)}</pre>
        <div className="grid grid-cols-2 gap-3">
          <Box title="Call stack" hint="Running now" items={[...f.stack].reverse()} /><Box title="Async operations" hint="Handled by the runtime" items={f.timers} />
          <Box title="Microtask queue" hint="Promises, always first" items={f.micro} /><Box title="Callback queue" hint="Timers and I/O" items={f.macro} />
          <div className="well col-span-2 min-h-32"><h3 className="text-sm font-medium">Output</h3><pre className="mt-1 font-mono text-sm leading-6">{f.out.join("\n")}</pre></div>
        </div>
      </div>
      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[1fr_auto]">
        <Note>{f.note}</Note>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-main" onClick={() => { if (end) setAt(0); setPlaying(!playing); }}>{playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{playing ? "Pause" : end ? "Run again" : "Run"}</button>
          <button type="button" className="btn" disabled={end} onClick={() => { setPlaying(false); step(); }}><StepForward size={16} aria-hidden />Step</button>
          <button type="button" className="btn" onClick={() => { setPlaying(false); setAt(0); }}><RotateCcw size={16} aria-hidden />Reset</button>
        </div>
      </div>
      <div className="mt-8 border-t border-line pt-6">
        <h3 className="font-medium">What this means for a server</h3><p className="mt-1 text-sm text-soft">Each request waits on a 100 ms query. Simulated times.</p>
        <div className="mt-4 grid gap-6 sm:grid-cols-[14rem_1fr]"><Slider label="Requests at once" value={n} min={1} max={30} onChange={setN} />
          <ul className="space-y-3">{[["Blocking", true], ["Non-blocking", false]].map(([label, b]) => { const ms = ioTime(n, b as boolean); return <li key={label as string}><div className="flex justify-between text-sm"><span>{label}</span><span className="tabular-nums">{ms.toLocaleString("en")} ms</span></div><div className="mt-1 h-2 rounded bg-raised"><motion.div className={`h-2 rounded ${b ? "bg-soft" : "bg-accent"}`} animate={{ width: `${(ms / 3000) * 100}%` }} /></div></li>; })}</ul></div>
      </div>
    </div>
  );
}
