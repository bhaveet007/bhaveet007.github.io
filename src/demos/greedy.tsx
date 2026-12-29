"use client";
import { useState } from "react";
import { Choice, Note } from "@/components/ui";
import { best, DAY, greedy, randomDay, RULES, score, TRAPS, type Goal } from "./shared-greedy.ts";
import { Frame } from "./shared-problem-solving.tsx";
type Set = keyof typeof TRAPS | "random";
const SETS: { id: Set; label: string }[] = [{ id: "value", label: "One valuable meeting" }, { id: "long", label: "One long early meeting" }, { id: "short", label: "Short ones in the way" }, { id: "random", label: "Random day" }];
const time = (s: number) => `${String(8 + Math.floor(s / 2)).padStart(2, "0")}:${s % 2 ? "30" : "00"}`;
export default function Demo() {
  const [set, setSet] = useState<Set>("value"), [seed, setSeed] = useState(4), [goal, setGoal] = useState<Goal>("value"), [rule, setRule] = useState(0);
  const all = set === "random" ? randomDay(seed) : TRAPS[set], kept = greedy(all, RULES[rule].key), ideal = best(all, goal), top = score(ideal, goal), got = score(kept, goal), unit = goal === "count" ? "meetings" : "points";
  const say = (v: number) => (goal === "count" ? `${v} meeting${v === 1 ? "" : "s"}` : `${v} points`);
  return (
    <Frame title="One room, overlapping requests, and four simple rules" foot="The greedy rules and the exact answer are both computed in your browser. The exact answer uses dynamic programming.">
      <div className="flex flex-wrap gap-2"><Choice label="Requests" value={set} options={SETS} onChange={setSet} />{set === "random" && <button type="button" className="btn" onClick={() => setSeed(seed + 1)}>Another day</button>}</div>
      <div className="grid gap-5 md:grid-cols-2"><div><h3 className="label mb-2">Aim for</h3><Choice label="Aim for" value={goal} options={[{ id: "count", label: "Most meetings" }, { id: "value", label: "Highest total value" }]} onChange={setGoal} /></div><div><h3 className="label mb-2">Always take the one that</h3><Choice label="Greedy rule" value={String(rule)} options={RULES.map((r, i) => ({ id: String(i), label: ["finishes first", "starts first", "is shortest", "has the highest value"][i] }))} onChange={(v) => setRule(+v)} /></div></div>
      <div><ol className="space-y-1.5">{all.map((m) => { const mine = kept.includes(m), should = ideal.includes(m); return (
        <li key={m.id} className="grid grid-cols-[1fr_5.5rem] items-center gap-3"><div className="relative h-9 rounded bg-raised/60"><div className={`absolute inset-y-0 flex items-center overflow-hidden whitespace-nowrap rounded border px-1.5 text-xs sm:text-sm ${mine ? "border-accent bg-accent/25" : "border-dashed border-soft bg-bg"}`} style={{ left: `${(100 * m.start) / DAY}%`, width: `${(100 * (m.end - m.start)) / DAY}%` }}><span className="font-semibold">{m.id}</span><span className="sr-only">, {time(m.start)} to {time(m.end)}, value {m.value}</span>{goal === "value" && <span aria-hidden className="ml-1.5 text-soft">{m.value}</span>}</div></div>
          <span className="text-xs leading-tight text-soft">{mine ? "Greedy" : "Skipped"}{should ? ", in best" : ""}</span></li>); })}</ol>
        <div aria-hidden className="mt-1 grid grid-cols-[1fr_5.5rem] gap-3 text-xs text-soft"><div className="flex justify-between">{[0, 8, 16, 24].map((s) => <span key={s}>{time(s)}</span>)}</div></div></div>
      <Note tone={got < top ? "border-bad" : "border-good"}>{got < top ? `This rule gets ${say(got)}, but ${say(top)} were possible with ${ideal.map((m) => m.id).join(", ")}.` : `This rule gets ${say(got)}, which is the best possible here.`} {rule === 0 && goal === "count" ? "For counting meetings, that always holds: swapping in the earliest finish never blocks anything later." : got === top ? "Matching once is not a proof, so try the other days." : ""}</Note>
      <table className="w-full text-left text-sm"><thead className="text-soft"><tr><th className="py-1 font-normal">Rule</th><th className="font-normal">Takes</th><th className="text-right font-normal">Total {unit}</th></tr></thead><tbody>{RULES.map((r) => { const k = greedy(all, r.key), v = score(k, goal); return <tr key={r.name} className="border-t border-line"><td className="py-2">{r.name}</td><td className="font-mono">{k.map((m) => m.id).join(" ")}</td><td className={`text-right tabular-nums ${v < top ? "text-warn" : "text-good"}`}>{v}{v < top ? `, ${top - v} short` : ", best"}</td></tr>; })}<tr className="border-t border-line"><td className="py-2">Exact answer</td><td className="font-mono">{[...ideal].map((m) => m.id).join(" ")}</td><td className="text-right tabular-nums">{top}</td></tr></tbody></table>
    </Frame>
  );
}
