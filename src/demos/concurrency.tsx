"use client";
import { useMemo, useState } from "react";
import { Choice, Note, Stat } from "@/components/ui";
import { blocked, done, explore, finished, NAMES, play, PROGRAMS, start, step, type Mode } from "./shared-concurrency.ts";
const MODES: { id: Mode; label: string }[] = [{ id: "none", label: "No protection" }, { id: "lock", label: "Lock" }, { id: "cas", label: "Compare-and-swap" }];
export default function Interleavings() {
  const [past, setPast] = useState(() => [start("none"), play("none", "A"), play("none", "AB")]), w = past.at(-1)!;
  const all = useMemo(() => explore(w.mode), [w.mode]), over = finished(w), reset = (m: Mode) => setPast([start(m)]);
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">You are the scheduler</h2>
      <p className="mt-1 text-sm text-soft">Two threads each add 1 to a counter, so it should end at 2. Choose who runs next and try to make it end at 1.</p>
      <div className="mt-5"><Choice label="Protection" value={w.mode} options={MODES} onChange={reset} /></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">{w.threads.map((t, i) => { const stop = done(w, i), wait = blocked(w, i); return (
        <section key={i} className="well" aria-label={`Thread ${NAMES[i]}`}>
          <div className="flex items-baseline justify-between"><h3 className="font-medium">Thread {NAMES[i]}</h3><span className={`text-sm ${wait ? "text-warn" : stop ? "text-good" : "text-soft"}`}>{wait ? "waiting for the lock" : stop ? "finished" : t.seen === null ? "has read nothing" : `read ${t.seen}`}{t.retries > 0 && `, ${t.retries} retry`}</span></div>
          <ol className="mt-2 space-y-1">{PROGRAMS[w.mode].map((op, k) => <li key={op} aria-current={k === t.at ? "step" : undefined} className={`flex justify-between gap-2 rounded border px-2 py-1 font-mono text-[13px] ${k === t.at ? "border-accent bg-accent/15" : "border-transparent text-soft"}`}><span>{op}</span><span>{k < t.at ? "done" : k === t.at ? "next" : ""}</span></li>)}</ol>
          <button type="button" className="btn btn-main mt-3 w-full" disabled={stop || wait} onClick={() => setPast([...past, step(w, i)])}>Run one step of {NAMES[i]}</button>
        </section>); })}</div>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn" disabled={past.length < 2} onClick={() => setPast(past.slice(0, -1))}>Step back</button><button type="button" className="btn" onClick={() => reset(w.mode)}>Start over</button></div>
      <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Counter" value={w.value} tone={over ? (w.value === 2 ? "text-good" : "text-bad") : ""} /><Stat label="Expected at the end" value={2} /><Stat label="Possible orders" value={all.orders} /><Stat label="Orders that end right" value={`${all.right} of ${all.orders}`} tone={all.right < all.orders ? "text-warn" : "text-good"} /></dl>
      <div className="mt-5 grid gap-5 sm:grid-cols-2"><Note tone={over ? (w.value === 2 ? "border-good" : "border-bad") : "border-accent"}>{over ? (w.value === 2 ? (w.mode === "none" ? "Right this time, but only because one thread ran completely before the other." : "Both updates survived. With this protection every possible order gives 2.") : "One update was lost. Both threads read the same value and the second write covered the first.") : w.mode === "lock" ? "While one thread holds the lock, the other cannot begin." : w.mode === "cas" ? "The final write succeeds only if the counter still holds the value that was read." : "Reading, adding and writing are separate steps, so the other thread can run in between."}</Note>
        <ol className="space-y-1 font-mono text-[13px] text-soft" aria-label="What happened">{w.log.map((l, i) => <li key={i}>{i + 1}. {l}</li>)}</ol></div>
    </div>
  );
}
