"use client";
import { useState } from "react";
import { Choice, Note, Slider, Stat } from "@/components/ui";
import { rollout, type Method } from "./shared-software-construction.ts";
const METHODS: { id: Method; label: string }[] = [{ id: "flag", label: "Hash flag and user" }, { id: "user", label: "Hash user only" }, { id: "random", label: "Random each visit" }];
const SAYS: Record<Method, string> = {
  flag: "Each user has a fixed bucket per flag. Raising the percentage only adds people, and the two flags reach unrelated groups.",
  user: "The bucket ignores the flag's name, so the same people receive every new feature first. If they complain, you cannot tell which flag caused it.",
  random: "A new draw on every visit makes features appear and vanish for the same person. Press Visit again and watch the switched count.",
};
export default function FlagRollout() {
  const [method, setMethod] = useState<Method>("flag"), [a, setA] = useState(25), [b, setB] = useState(25), [visit, setVisit] = useState(0);
  const r = rollout(method, a, b, visit), expected = Math.round((r.a * r.b) / r.rows.length);
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Roll two features out to 120 users</h2>
      <p className="mt-1 text-sm text-soft">Each cell is one user. C has the new checkout, S has the new search, CS has both.</p>
      <div className="mt-5"><Choice label="How users are chosen" value={method} options={METHODS} onChange={setMethod} /></div>
      <div className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2"><Slider label="New checkout" value={a} min={0} max={100} step={5} unit="%" onChange={setA} /><Slider label="New search" value={b} min={0} max={100} step={5} unit="%" onChange={setB} /></div>
      <div role="img" aria-label={`${r.a} users have checkout, ${r.b} have search, ${r.both} have both`} className="mt-5 grid grid-cols-10 gap-1 sm:grid-cols-[repeat(20,minmax(0,1fr))]">
        {r.rows.map((u, i) => <span key={i} className={`grid h-7 place-items-center rounded border font-mono text-[12px] ${u.a && u.b ? "border-warn bg-warn/15" : u.a ? "border-accent bg-accent/15" : u.b ? "border-accent2 bg-accent2/15" : "border-line text-soft"} ${u.flipped ? "outline-2 outline-bad" : ""}`}>{u.a && u.b ? "CS" : u.a ? "C" : u.b ? "S" : ""}</span>)}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Checkout" value={r.a} /><Stat label="Search" value={r.b} /><Stat label={`Both (about ${expected} if unrelated)`} value={r.both} tone={r.both > expected * 2 ? "text-warn" : ""} /><Stat label="Switched since last visit" value={r.flipped} tone={r.flipped ? "text-bad" : ""} /></dl>
      <div className="mt-5 flex flex-wrap items-start gap-4"><button type="button" className="btn btn-main" onClick={() => setVisit(visit + 1)}>Visit again ({visit + 1})</button><div className="min-w-0 flex-1 basis-72"><Note tone={method === "flag" ? "border-good" : "border-warn"}>{SAYS[method]}</Note></div></div>
    </div>
  );
}
