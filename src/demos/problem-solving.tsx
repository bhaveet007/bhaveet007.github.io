"use client";
import { useMemo, useState } from "react";
import { Choice, Note, Slider, Stat } from "@/components/ui";
import { everyPair, shuffle, sortedNumbers, twoEnds } from "./shared-problem-solving.ts";
import { Frame, Stepper } from "./shared-problem-solving.tsx";
export default function Demo() {
  const [n, setN] = useState(12), [goal, setGoal] = useState(50), [order, setOrder] = useState<"sorted" | "shuffled">("sorted"), [at, setAt] = useState(4);
  const nums = useMemo(() => { const a = sortedNumbers(n, 21); return order === "sorted" ? a : shuffle(a, 8); }, [n, order]);
  const slow = useMemo(() => everyPair(nums, goal), [nums, goal]), steps = useMemo(() => twoEnds(nums, goal), [nums, goal]);
  const step = Math.min(at, steps.length - 1), s = steps[step], end = step === steps.length - 1, dropped = new Map<string, true>();
  // A dropped row or column covers only the pairs still inside the two ends at that moment.
  steps.slice(0, step + 1).forEach(({ l, r, drops }) => { for (let k = l; k <= r; k++) if (drops === "row" ? k > l : k < r) dropped.set(drops === "row" ? `${l},${k}` : `${k},${r}`, true); });
  const wrong = Math.abs(s.best.sum - goal) > Math.abs(slow.best.sum - goal);
  return (
    <Frame title="Find the two numbers whose sum is closest to a target" foot="Both methods run in your browser on the same generated numbers. The counts are comparisons actually made.">
      <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2"><Slider label="How many numbers" value={n} min={4} max={16} onChange={setN} /><Slider label="Target sum" value={goal} min={5} max={150} onChange={setGoal} /></div>
      <Choice label="Order of the input" value={order} options={[{ id: "sorted", label: "Sorted input" }, { id: "shuffled", label: "Shuffle it" }]} onChange={setOrder} />
      <Stepper step={step} last={steps.length - 1} onStep={setAt} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
        <div aria-hidden className="grid gap-[2px] text-center font-mono text-[10px] sm:text-xs" style={{ gridTemplateColumns: `repeat(${n + 1}, minmax(0, 1fr))` }}>
          <span />{nums.map((x, j) => <span key={j} className={j === s.r ? "font-bold text-ink" : "text-soft"}>{x}</span>)}
          {nums.flatMap((x, i) => [<span key={`h${i}`} className={`grid place-items-center ${i === s.l ? "font-bold text-ink" : "text-soft"}`}>{x}</span>, ...nums.map((_, j) => {
            const here = i === s.l && j === s.r, best = i === s.best.l && j === s.best.r;
            return <span key={`${i},${j}`} className={`grid aspect-square place-items-center rounded-[3px] ${j <= i ? "" : here ? "bg-accent text-bg" : best ? "bg-good text-bg" : dropped.has(`${i},${j}`) ? "border border-line text-soft" : "bg-accent/20"}`}>{j <= i ? "" : here ? "?" : best ? "✓" : dropped.has(`${i},${j}`) ? "·" : ""}</span>;
          })])}
        </div>
        <div className="space-y-5">
          <p className="text-sm text-soft">Each square is one pair. Filled squares are still possible, a dot is ruled out, ? is the pair being checked and ✓ is the best so far.</p>
          <Note tone={end && wrong ? "border-bad" : "border-accent"}>{nums[s.l]} + {nums[s.r]} = {s.sum}. {s.drops === "row" ? `Below ${goal}, and every other partner left for ${nums[s.l]} should be smaller, so its whole row goes.` : `Not below ${goal}, and every other partner left for ${nums[s.r]} should be larger, so its whole column goes.`}{end && (wrong ? ` The result, ${s.best.sum}, is wrong: ${slow.best.sum} was possible. The reasoning needs sorted input.` : ` Best sum: ${s.best.sum}.`)}</Note>
          <dl className="grid grid-cols-2 gap-4"><Stat label="Checking every pair" value={`${slow.checks} checks`} /><Stat label="Using the invariant" value={`${step + 1} of ${steps.length}`} tone="text-good" /></dl>
          <p className="text-sm text-soft">At 100,000 numbers that would be about 5 billion checks against 99,999, plus the cost of sorting once.</p>
        </div>
      </div>
    </Frame>
  );
}
