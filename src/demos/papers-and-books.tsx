"use client";
import { useState } from "react";
import { Note, Stat } from "@/components/ui";
import { canSend, compare, PROCESSES, same, SLOTS, stamp, type Message, type Point } from "./shared-papers-and-books.ts";
const START: Message[] = [{ from: { p: 0, at: 0 }, to: { p: 1, at: 1 } }, { from: { p: 1, at: 2 }, to: { p: 2, at: 3 } }];
const name = ({ p, at }: Point) => `${"ABC"[p]}${at + 1}`;
export default function Clocks() {
  const [messages, setMessages] = useState(START), [a, setA] = useState<Point>({ p: 0, at: 0 }), [b, setB] = useState<Point | null>({ p: 2, at: 1 });
  const grid = stamp(messages), at = (x: Point) => grid[x.p][x.at], rel = b && compare(at(a).vector, at(b).vector), send = b !== null && canSend(messages, a, b);
  // The first press picks one event, the second picks the event to compare it with, and a third starts again.
  const pick = (x: Point) => { if (b === null && !same(a, x)) setB(x); else { setA(x); setB(null); } };
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Which event came first?</h2>
      <p className="mt-1 text-sm text-soft">Three machines share no clock. Time runs left to right, and lines are messages. Pick two events to compare them, then add a message and see what changes.</p>
      <div className="mt-5 grid grid-cols-[1.25rem_1fr] gap-x-2">
        <div className="grid grid-rows-3 text-sm text-soft">{["A", "B", "C"].map((n) => <span key={n} className="self-center">{n}</span>)}</div>
        <div className="relative">
          <svg viewBox={`0 0 ${SLOTS} ${PROCESSES}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
            {[0, 1, 2].map((p) => <line key={p} x1="0" x2={SLOTS} y1={p + 0.5} y2={p + 0.5} stroke="var(--color-line)" strokeWidth="2" vectorEffect="non-scaling-stroke" />)}
            {messages.map((m) => <line key={name(m.to)} x1={m.from.at + 0.5} y1={m.from.p + 0.5} x2={m.to.at + 0.5} y2={m.to.p + 0.5} stroke="var(--color-accent2)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />)}
          </svg>
          <div className="relative grid grid-cols-5">{grid.flatMap((row, p) => row.map((s, k) => { const x = { p, at: k }, first = same(a, x), second = b !== null && same(b, x); return (
            <div key={name(x)} className="grid h-24 place-items-center"><button type="button" aria-pressed={first || second} aria-label={`Event ${name(x)}, Lamport ${s.lamport}, vector ${s.vector.join(" ")}`} onClick={() => pick(x)} className={`min-h-14 w-[3.1rem] rounded-lg border text-[12px] leading-tight tabular-nums sm:w-20 sm:text-sm ${first || second ? "border-accent bg-raised outline-2 outline-accent" : "border-line bg-panel hover:border-accent"}`}><span className="font-medium">{name(x)}</span><span className="block">{s.lamport}</span><span className="block font-mono text-[11px] text-soft sm:text-[13px]">{s.vector.join(",")}</span></button></div>); }))}</div>
        </div>
      </div>
      <p className="mt-2 text-sm text-soft">Each box shows the event, its Lamport number and its vector clock (A, B, C).</p>
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn btn-main" disabled={!send} onClick={() => setMessages([...messages, { from: a, to: b! }])}>{b ? `Send a message from ${name(a)} to ${name(b)}` : "Pick a second event"}</button><button type="button" className="btn" disabled={!messages.length} onClick={() => setMessages(messages.slice(0, -1))}>Remove last message</button><button type="button" className="btn" onClick={() => setMessages(START)}>Reset messages</button></div>
      <dl className="mt-5 grid grid-cols-3 gap-4"><Stat label={`${name(a)} Lamport`} value={at(a).lamport} /><Stat label={b ? `${name(b)} Lamport` : "Second event"} value={b ? at(b).lamport : "none"} /><Stat label="Messages" value={messages.length} /></dl>
      <div className="mt-5"><Note tone={rel === "concurrent" ? "border-warn" : "border-accent"}>{!b ? `${name(a)} is selected. Pick another event to compare.` : rel === "before" ? `${name(a)} happened before ${name(b)}: a chain of steps and messages links them, so every number in its vector is no larger.` : rel === "after" ? `${name(a)} happened after ${name(b)}: a chain of steps and messages leads back to it.` : `${name(a)} and ${name(b)} are concurrent. Neither could have influenced the other.${at(a).lamport !== at(b).lamport ? " Their Lamport numbers differ all the same, so a smaller number does not prove that an event came first." : ""}`}</Note></div>
      {b && !send && <p className="mt-3 text-sm text-soft">A message must go to another machine, to a later column, and to an event that does not already receive one.</p>}
    </div>
  );
}
