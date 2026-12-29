"use client";
import { useMemo, useState } from "react";
import { Note, Slider, Stat } from "@/components/ui";
import { accuracy, bisect, random, RELEASES } from "./shared-debugging.ts";
export default function Bisect() {
  const [bad, setBad] = useState(23), [rate, setRate] = useState(60), [runs, setRuns] = useState(1), [seed, setSeed] = useState(1), [shown, setShown] = useState(2);
  const b = useMemo(() => bisect(bad, rate, runs, random(seed)), [bad, rate, runs, seed]), right = useMemo(() => accuracy(rate, runs), [rate, runs]);
  const steps = b.steps.slice(0, shown), done = shown >= b.steps.length, now = steps.at(-1) ?? { low: 0, high: RELEASES };
  const again = (f: () => void) => { f(); setShown(0); };
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Find the release that broke it</h2>
      <p className="mt-1 text-sm text-soft">Release 0 was good and release {RELEASES} is bad. Each step tests the middle of what is left. The bug is flaky, so a bad release sometimes passes.</p>
      <div className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-3">
        <Slider label="Release that has the bug" value={bad} min={1} max={RELEASES} onChange={(n) => again(() => setBad(n))} /><Slider label="How often the bug shows" value={rate} min={20} max={100} step={5} unit="%" onChange={(n) => again(() => setRate(n))} /><Slider label="Test runs per release" value={runs} min={1} max={10} onChange={(n) => again(() => setRuns(n))} />
      </div>
      <ol className="mt-5 grid grid-cols-8 gap-1 sm:grid-cols-[repeat(16,minmax(0,1fr))]" aria-label="Releases">{Array.from({ length: RELEASES }, (_, i) => i + 1).map((n) => { const s = steps.find((x) => x.release === n), open = n > now.low && n <= now.high; return (
        <li key={n} className={`grid h-9 place-items-center rounded border text-[12px] leading-none tabular-nums ${s ? (s.failed ? "border-bad bg-bad/15" : "border-good bg-good/15") : open ? "border-accent bg-accent/15" : "border-line text-soft opacity-60"}`}>{n}{s && <span className="text-[11px]">{s.failed ? "fail" : "pass"}</span>}</li>); })}</ol>
      <p className="mt-2 text-sm text-soft">Highlighted releases are still suspects: {now.high - now.low} left.</p>
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn btn-main" disabled={done} onClick={() => setShown(shown + 1)}>Test release {done ? "" : b.steps[shown].release}</button><button type="button" className="btn" disabled={done} onClick={() => setShown(b.steps.length)}>Finish the search</button><button type="button" className="btn" onClick={() => again(() => setSeed(seed + 1))}>Search again</button></div>
      <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Steps" value={`${steps.length} of ${b.steps.length}`} /><Stat label="Test runs used" value={steps.reduce((a, s) => a + s.runs, 0)} /><Stat label="Blamed release" value={done ? b.found : "not yet"} tone={done ? (b.found === bad ? "text-good" : "text-bad") : ""} /><Stat label="Right answer in 1,000 searches" value={`${right}%`} tone={right < 90 ? "text-warn" : "text-good"} /></dl>
      <div className="mt-5"><Note tone={done && b.found !== bad ? "border-bad" : "border-accent"}>{!done ? "Halving finds one release among 64 in six steps. One false pass sends the search to the wrong half, and it never comes back." : b.found === bad ? `Release ${b.found} is the culprit. With ${runs} ${runs === 1 ? "run" : "runs"} per release, searches at this failure rate are right ${right}% of the time.` : `Wrong: the search blames ${b.found}, but the bug came in at ${bad}. A bad release passed by luck. Use more runs per release.`}</Note></div>
    </div>
  );
}
