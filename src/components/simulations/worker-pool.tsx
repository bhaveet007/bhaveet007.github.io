"use client";
import { motion } from "framer-motion";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useState } from "react";
import { counter, create, duration, finished, serialTime, tick } from "@/simulations/worker-pool.ts";
import { Choice, Note, Slider, Stat, useClock } from "../ui";
export function WorkerPool() {
  const [n, setN] = useState(3), [jobs, setJobs] = useState(18), [pool, setPool] = useState(() => create(3, 18)), [playing, setPlaying] = useState(false), [safe, setSafe] = useState<"no" | "yes">("no");
  const over = finished(pool), started = pool.t > 0, value = counter(n, 250, safe === "yes");
  const ref = useClock<HTMLDivElement>(playing && !over, 420, () => setPool(tick));
  const reset = (w = n, j = jobs) => { setN(w); setJobs(j); setPool(create(w, j)); setPlaying(false); };
  const full = pool.channel.length === pool.cap && pool.next <= pool.jobs;
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <div className="grid items-end gap-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
        <Slider label="Workers" value={n} min={1} max={8} onChange={(v) => reset(v)} /><Slider label="Jobs" value={jobs} min={4} max={40} onChange={(v) => reset(n, v)} />
        <div className="flex gap-2"><button type="button" className="btn btn-main" onClick={() => { if (over) setPool(create(n, jobs)); setPlaying(over || !playing); }}>{playing && !over ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{over ? "Run again" : playing ? "Pause" : "Start"}</button><button type="button" className="btn" onClick={() => reset()}><RotateCcw size={16} aria-hidden />Reset</button></div>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_2fr_1fr]">
        <div className="well"><h3 className="text-sm font-medium">Producer and channel</h3><p className="text-[13px] text-soft">{Math.max(0, jobs - pool.next + 1)} jobs still to send</p>
          <ol className="mt-3 grid grid-cols-4 gap-2" aria-label="Buffered channel">{Array.from({ length: pool.cap }, (_, i) => <li key={i} className={`grid h-11 place-items-center rounded-md border font-mono text-sm ${pool.channel[i] ? "border-accent bg-accent/20" : "border-dashed border-line"}`}>{pool.channel[i] ?? ""}</li>)}</ol></div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Workers">{pool.workers.map((w) => (
          <li key={w.id} className={`well ${w.job ? "border-accent" : ""}`}><span className="text-sm font-medium">Worker {w.id + 1}</span><span className="block text-[13px] text-soft">{w.job ? `Job ${w.job}` : over ? "Returned" : "Waiting"}</span>
            <span className="mt-2 block h-1.5 rounded bg-raised"><motion.span className="block h-1.5 rounded bg-accent" animate={{ width: w.job ? `${(1 - (w.left - 1) / duration(w.job)) * 100}%` : "0%" }} /></span><span className="mt-1 block text-[13px] tabular-nums text-soft">{w.done} done</span></li>))}</ul>
        <dl className="well grid grid-cols-3 gap-3 lg:grid-cols-1"><Stat label="Completed" value={`${pool.done.length} / ${jobs}`} /><Stat label="Time steps" value={pool.t} /><Stat label="One worker needs" value={serialTime(jobs)} /></dl>
      </div>
      <div className="mt-5"><Note>{over ? `All ${jobs} jobs finished in ${pool.t} steps. With one worker the work alone takes ${serialTime(jobs)}.` : !started ? "Choose the workers and jobs, then start." : full ? "The channel is full, so the producer waits. That is backpressure." : "Idle workers receive the next job as soon as it is in the channel."}</Note></div>
      <div className="mt-8 border-t border-line pt-6"><h3 className="font-medium">What happens without synchronisation</h3><p className="mt-1 text-sm text-soft">{n} goroutines each add 1 to a shared counter 250 times.</p>
        <div className="mt-4 flex flex-wrap items-center gap-6"><Choice label="Synchronisation" value={safe} options={[{ id: "no", label: "counter++" }, { id: "yes", label: "atomic.Add" }]} onChange={setSafe} />
          <p className="text-lg tabular-nums"><strong className={value === n * 250 ? "text-good" : "text-bad"}>{value}</strong> of {n * 250} {value === n * 250 ? (safe === "yes" ? "counted" : "counted. One goroutine has nothing to race with") : `counted. ${n * 250 - value} updates were lost`}</p></div></div>
      <p className="mt-6 text-sm text-soft">A simplified simulation. Real scheduling and timings vary.</p>
    </div>
  );
}
