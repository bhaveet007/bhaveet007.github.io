"use client";
import { useState } from "react";
import { Note, Slider, Stat } from "@/components/ui";
import { combinations, plain, shuffle, survivors } from "./shared-scalability";

const CUSTOMERS = 48;
const name = (i: number) => `C${i + 1}`;

export default function ShuffleSharding() {
  const [workers, setWorkers] = useState(16), [size, setSize] = useState(4), [seed, setSeed] = useState(4), [bad, setBad] = useState(6);
  // Plain sharding needs whole groups, so the worker count moves to the next multiple.
  const total = Math.ceil(workers / size) * size;
  const views = [
    { title: "Plain sharding", text: "Customers share fixed groups of workers.", shards: plain(CUSTOMERS, total, size) },
    { title: "Shuffle sharding", text: "Each customer draws its own set of workers.", shards: shuffle(CUSTOMERS, total, size, seed) },
  ].map((v) => { const left = survivors(v.shards, bad); return { ...v, left, down: left.filter((n, i) => n === 0 && i !== bad).length, partial: left.filter((n) => n > 0 && n < size).length }; });
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-xl font-semibold">One bad customer: who else goes down?</h2>
      <p className="mt-1 max-w-[44rem] text-soft">Customer {name(bad)} sends a request that crashes every worker it can reach. Pick another customer to be the bad one.</p>
      <div className="mt-5 grid items-end gap-5 sm:grid-cols-[1fr_1fr_auto]">
        <Slider label="Workers" value={total} min={Math.ceil(8 / size) * size} max={24} step={size} onChange={setWorkers} />
        <Slider label="Workers per customer" value={size} min={2} max={4} onChange={setSize} />
        <button type="button" className="btn" onClick={() => setSeed(seed + 1)}>Deal new sets</button>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">{views.map((v) => (
        <section key={v.title} className="well" aria-label={v.title}>
          <h3 className="font-medium">{v.title}</h3><p className="text-sm text-soft">{v.text}</p>
          <ul className="mt-3 flex flex-wrap gap-1" aria-label="Workers">{Array.from({ length: total }, (_, w) => { const dead = v.shards[bad].includes(w); return <li key={w} className={`grid h-9 w-8 place-items-center rounded border text-[12px] tabular-nums ${dead ? "border-bad bg-bad/15 text-bad" : "border-line text-soft"}`}><span aria-hidden>{dead ? "✕" : w + 1}</span><span className="sr-only">Worker {w + 1} {dead ? "crashed" : "up"}</span></li>; })}</ul>
          <div className="mt-4 grid grid-cols-6 gap-1 sm:grid-cols-8" role="group" aria-label={`Customers under ${v.title.toLowerCase()}`}>{v.left.map((n, i) => (
            <button key={i} type="button" aria-pressed={i === bad} onClick={() => setBad(i)} aria-label={`${name(i)}: ${n} of ${size} workers left. Make this the bad customer`}
              className={`min-h-11 rounded border text-[12px] leading-tight tabular-nums hover:border-accent ${i === bad ? "border-accent2 bg-accent2/15" : n === 0 ? "border-bad bg-bad/15 text-bad" : n < size ? "border-warn/60 text-warn" : "border-line text-soft"}`}>
              {name(i)}<span className="block">{i === bad ? "bad" : n === 0 ? "down" : `${n}/${size}`}</span>
            </button>))}</div>
          <dl className="mt-4 grid grid-cols-2 gap-4"><Stat label="Others fully down" value={`${v.down} of ${CUSTOMERS - 1}`} tone={v.down ? "text-bad" : "text-good"} /><Stat label="Others with fewer workers" value={v.partial} /></dl>
        </section>))}</div>
      <div className="mt-5"><Note tone={views[1].down ? "border-warn" : "border-good"}>{total} workers taken {size} at a time make {combinations(total, size).toLocaleString("en-IN")} possible sets but only {total / size} plain groups. Shuffling took down {views[1].down} other {views[1].down === 1 ? "customer" : "customers"}; plain sharding took down {views[0].down}. Those with some workers left stay up only if clients retry on another worker.</Note></div>
      <p className="mt-3 text-sm text-soft">Computed in your browser from a seeded random deal. The workers and customers are simulated.</p>
    </div>
  );
}
