"use client";
import { useState } from "react";
import { Note, Slider } from "@/components/ui";
import { MAX_N, measure, SUBSET_LIMIT, type Job } from "./shared-complexity.ts";
import { Frame } from "./shared-problem-solving.tsx";
const JOBS: { job: Job; name: string; growth: string; colour: string }[] = [
  { job: "subsets", name: "List every subset", growth: "2ⁿ", colour: "var(--color-ai)" }, { job: "pairs", name: "Compare all pairs", growth: "n²", colour: "var(--color-traffic)" },
  { job: "merge", name: "Merge sort", growth: "n log n", colour: "var(--color-dist)" }, { job: "scan", name: "Scan a list", growth: "n", colour: "var(--color-money)" }, { job: "binary", name: "Binary search", growth: "log n", colour: "var(--color-data)" },
];
// Rounded because Node and the browser can differ in the last digit of a logarithm, which breaks hydration.
const TOP = 6, x = (n: number) => +((100 * (n - 2)) / (MAX_N - 2)).toFixed(2), y = (steps: number) => +(100 - (100 * Math.log10(steps)) / TOP).toFixed(2);
const show = (v: number) => v.toLocaleString("en-GB");
export default function Demo() {
  const [n, setN] = useState(16), [on, setOn] = useState<Job[]>(JOBS.map((j) => j.job)), [runs] = useState(() => Object.fromEntries(JOBS.map((j) => [j.job, measure(j.job)])) as Record<Job, ReturnType<typeof measure>>);
  const at = (job: Job) => runs[job][n - 2]?.steps, double = (job: Job) => { const a = at(job), b = runs[job][n * 2 - 2]?.steps; return a && b ? `×${(b / a).toFixed(1)}` : "off the chart"; };
  const shown = JOBS.filter((j) => on.includes(j.job));
  return (
    <Frame title="Steps counted while five algorithms run" foot={`Every point is a count from running the algorithm in your browser, not a formula. Listing subsets stops at ${SUBSET_LIMIT} items, where it already takes ${show(2 ** SUBSET_LIMIT)} steps.`}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Lines shown">{JOBS.map((j) => <button key={j.job} type="button" className="btn" aria-pressed={on.includes(j.job)} onClick={() => setOn(on.includes(j.job) ? on.filter((o) => o !== j.job) : [...on, j.job])}>{j.name}</button>)}</div>
      <div>
        <p className="label mb-3">Steps (each line up is ten times more)</p>
        <div className="grid grid-cols-[3.8rem_1fr_3.6rem] text-xs text-soft">
          <div className="relative h-72">{[0, 2, 4, 6].map((e) => <span key={e} className="absolute right-2 -translate-y-1/2 whitespace-nowrap tabular-nums" style={{ top: `${y(10 ** e)}%` }}>{["1", "", "100", "", "10,000", "", "1 million"][e]}</span>)}</div>
          <div className="relative h-72" onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const b = e.currentTarget.getBoundingClientRect(); setN(Math.round(Math.min(MAX_N, Math.max(2, 2 + ((e.clientX - b.left) / b.width) * (MAX_N - 2))))); }}>
            <svg className="h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`Steps against number of items on a logarithmic scale. The table below gives the values at ${n} items.`}>
              {[0, 1, 2, 3, 4, 5, 6].map((e) => <line key={e} x1="0" x2="100" y1={y(10 ** e)} y2={y(10 ** e)} stroke="var(--color-line)" vectorEffect="non-scaling-stroke" />)}
              <line x1={x(n)} x2={x(n)} y1="0" y2="100" stroke="var(--color-soft)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
              {shown.map((j) => <polyline key={j.job} points={runs[j.job].map((p) => `${x(p.n)},${y(p.steps)}`).join(" ")} fill="none" stroke={j.colour} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
            </svg>
            {shown.map((j) => at(j.job) && <span key={j.job} aria-hidden className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-panel" style={{ left: `${x(n)}%`, top: `${y(at(j.job))}%`, background: j.colour }} />)}
            {on.includes("subsets") && <span className="absolute translate-x-2 -translate-y-1/2 text-ink" style={{ left: `${x(SUBSET_LIMIT)}%`, top: `${y(2 ** SUBSET_LIMIT)}%` }}>2ⁿ</span>}
          </div>
          <div className="relative h-72 text-ink">{shown.filter((j) => j.job !== "subsets").map((j) => <span key={j.job} className="absolute left-2 -translate-y-1/2 whitespace-nowrap" style={{ top: `${y(runs[j.job].at(-1)!.steps)}%` }}>{j.growth}</span>)}</div>
        </div>
      </div>
      <Slider label="Items" value={n} min={2} max={MAX_N} onChange={setN} />
      <table className="w-full text-left text-sm"><thead className="text-soft"><tr><th className="py-1 font-normal">Work</th><th className="hidden font-normal sm:table-cell">Growth</th><th className="pl-3 text-right align-bottom font-normal">Steps at {n}</th><th className="pl-3 text-right align-bottom font-normal">If n doubles</th></tr></thead>
        <tbody>{JOBS.map((j) => <tr key={j.job} className="border-t border-line"><td className="py-2"><span aria-hidden className="mr-2 inline-block h-1 w-4 rounded align-middle" style={{ background: j.colour }} />{j.name}</td><td className="hidden sm:table-cell">{j.growth}</td><td className="text-right tabular-nums">{at(j.job) ? show(at(j.job)) : "not run"}</td><td className="text-right tabular-nums text-soft">{double(j.job)}</td></tr>)}</tbody></table>
      <Note>{at("subsets") ? `At ${n} items, listing subsets takes ${show(Math.round(at("subsets") / at("scan")))} times the work of a scan.` : `At ${n} items, listing subsets would need 2 to the power ${n} steps, so it is not run.`} Comparing all pairs takes {(at("pairs") / at("scan")).toFixed(1)} times a scan.</Note>
    </Frame>
  );
}
