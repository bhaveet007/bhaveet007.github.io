"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import { Choice, Note, Stat } from "@/components/ui";
import { best, build, STEPS, type Change } from "./shared-cloud-and-kubernetes.ts";
const START = ["from", "source", "tools", "manifest", "install", "build"], BEST = best();
const CHANGES: { id: Change; label: string }[] = [{ id: "source", label: "Source code" }, { id: "packages", label: "Package list" }, { id: "base", label: "Base image" }, { id: "nothing", label: "Nothing" }];
const TONE = { cached: "border-good text-good", rebuilt: "border-warn text-warn", failed: "border-bad text-bad", skipped: "border-line text-soft" };
export default function LayerCache() {
  const [order, setOrder] = useState(START), [change, setChange] = useState<Change>("source"), b = build(order, change), top = build(BEST, change);
  // FROM always comes first in an image, so only the steps after it can move.
  const move = (i: number, by: number) => { const next = [...order]; [next[i], next[i + by]] = [next[i + by], next[i]]; setOrder(next); };
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Reorder a Dockerfile to rebuild less</h2>
      <p className="mt-1 text-sm text-soft">The image was built once already. Choose what changed since, then move the steps and see which layers can be reused.</p>
      <p className="label mt-5 mb-2">What changed</p><Choice label="What changed" value={change} options={CHANGES} onChange={setChange} />
      <ol className="mt-5 space-y-2">{b.lines.map((l, i) => (
        <li key={l.id} className="well flex items-center gap-2 sm:gap-3">
          <div className="min-w-0 flex-1"><p className="break-words font-mono text-[13px]">{l.text}</p><p className="text-[13px] text-soft">{l.why}<span className="hidden sm:inline">, key {l.key}</span></p></div>
          <span className={`w-20 shrink-0 rounded border py-1 text-center text-[13px] leading-tight ${TONE[l.state]}`}>{l.state}<span className="block tabular-nums">{l.state === "rebuilt" ? `${l.seconds} s` : l.state === "cached" ? "0 s" : ""}</span></span>
          <div className="flex shrink-0 flex-col sm:flex-row"><button type="button" className="btn min-h-8 px-2 sm:min-h-11" aria-label={`Move ${l.text} up`} disabled={i < 2} onClick={() => move(i, -1)}><ArrowUp size={16} aria-hidden /></button><button type="button" className="btn min-h-8 px-2 sm:min-h-11" aria-label={`Move ${l.text} down`} disabled={i === 0 || i === order.length - 1} onClick={() => move(i, 1)}><ArrowDown size={16} aria-hidden /></button></div>
        </li>))}</ol>
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn btn-main" onClick={() => setOrder(BEST)}>Use the best order</button><button type="button" className="btn" onClick={() => setOrder(START)}>Back to the first order</button></div>
      <dl className="mt-5 grid grid-cols-3 gap-4"><Stat label="This build" value={b.ok ? `${b.seconds} s` : "fails"} tone={!b.ok ? "text-bad" : b.seconds > top.seconds ? "text-warn" : "text-good"} /><Stat label="Best order" value={`${top.seconds} s`} /><Stat label="Layers reused" value={`${b.lines.filter((l) => l.state === "cached").length} of ${order.length}`} /></dl>
      <div className="mt-5"><Note tone={!b.ok ? "border-bad" : b.seconds > top.seconds ? "border-warn" : "border-good"}>{!b.ok ? "This order cannot build, because a step runs before the files it needs are there." : change === "nothing" ? "Every key matches the last build, so nothing runs." : change === "base" ? "Everything sits on the base image, so a new one rebuilds every layer in any order." : b.seconds > top.seconds ? "Each key includes the layer below it, so one early change rebuilds everything after. Put steps that change often near the end." : "Only the steps that depend on the change run again."}</Note></div>
      <p className="mt-3 text-sm text-soft">Times are invented for illustration. The best order comes from trying every valid one, with source changes counted as nine times as common as package changes.</p>
    </div>
  );
}
