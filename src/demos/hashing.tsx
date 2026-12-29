"use client";
import { useMemo, useState } from "react";
import { Note, Slider } from "@/components/ui";
import { compare, KEYS, ownerOnRing, ring } from "./shared-hashing.ts";
import { Bar, Frame } from "./shared-problem-solving.tsx";
const NAMES = ["Asha", "Birch", "Coral", "Delta", "Ember", "Fern", "Grove", "Haze"], TURN = 2 ** 32;
const dot = (at: number, r: number) => { const a = (at / TURN) * 2 * Math.PI; return `${(100 + r * Math.sin(a)).toFixed(2)},${(100 - r * Math.cos(a)).toFixed(2)}`; };
const arc = (from: number, to: number) => `M${dot(from, 80)}A80,80 0 ${to - from > TURN / 2 ? 1 : 0} 1 ${dot(to, 80)}`;
export default function Demo() {
  const [{ before, after }, setNodes] = useState({ before: NAMES.slice(0, 4), after: NAMES.slice(0, 5) }), [copies, setCopies] = useState(12), [picked, setPicked] = useState("Ember");
  const r = useMemo(() => compare(before, after, copies), [before, after, copies]), spots = useMemo(() => ring(after, copies), [after, copies]), old = useMemo(() => ring(before, copies), [before, copies]);
  const change = (next: string[]) => setNodes({ before: after, after: next }), spare = NAMES.find((x) => !after.includes(x));
  const added = after.find((x) => !before.includes(x)), gone = before.find((x) => !after.includes(x)), fair = KEYS.length / after.length, share = (v: number) => `${v} keys (${((100 * v) / KEYS.length).toFixed(0)}%)`;
  // Cutting at the spots of both rings makes each piece have exactly one owner before and one after.
  const cuts = [...new Set([0, ...spots, ...old].map((s) => (typeof s === "number" ? s : s.at)))].sort((a, b) => a - b), pieces = cuts.map((from, i) => { const to = cuts[i + 1] ?? TURN - 1, now = ownerOnRing(spots, to === TURN - 1 ? TURN : to); return { from, to, now, moved: ownerOnRing(old, to === TURN - 1 ? TURN : to) !== now }; });
  return (
    <Frame title="Add or remove a server and count the keys that move" foot={`${KEYS.length} generated keys are hashed in your browser. The servers are only names; no data is stored or sent.`}>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-main" disabled={!spare} onClick={() => { change([...after, spare!]); setPicked(spare!); }}>Add {spare ?? "a server"}</button>{after.map((x) => <button key={x} type="button" className="btn" disabled={after.length < 3} onClick={() => { const rest = after.filter((y) => y !== x); change(rest); if (picked === x) setPicked(rest[0]); }}>Remove {x}</button>)}</div>
      <Slider label="Points on the ring for each server" value={copies} min={1} max={80} onChange={setCopies} />
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,20rem)_1fr]">
        <svg viewBox="0 0 200 200" className="mx-auto w-full max-w-80" role="img" aria-label={`Hash ring. ${picked} owns ${share(r.load[picked])}. ${share(r.ringMoved)} changed owner in the last change.`}>
          <circle cx="100" cy="100" r="80" fill="none" stroke="var(--color-line)" strokeWidth="14" />
          {pieces.map((p) => p.now === picked && <path key={`o${p.from}`} d={arc(p.from, p.to)} fill="none" stroke="var(--color-accent)" strokeWidth="14" />)}
          {pieces.map((p) => p.moved && <path key={`m${p.from}`} d={arc(p.from, p.to)} fill="none" stroke="var(--color-warn)" strokeWidth="4" transform="translate(100 100) scale(1.13) translate(-100 -100)" />)}
          {spots.map((s) => <path key={s.at} d={`M${dot(s.at, 72)}L${dot(s.at, 88)}`} stroke={s.node === picked ? "var(--color-ink)" : "var(--color-soft)"} strokeWidth={s.node === picked ? 2 : 0.8} />)}
          <text x="100" y="97" textAnchor="middle" fill="var(--color-ink)" fontSize="15" fontWeight="600">{picked}</text><text x="100" y="113" textAnchor="middle" fill="var(--color-soft)" fontSize="10">owns the thick arcs</text>
        </svg>
        <div className="space-y-5">
          <Note>{added ? `${added} joined.` : gone ? `${gone} left.` : "Nothing has changed yet."} The ring moved {share(r.ringMoved)}, {added ? `all of them to ${added}` : "only those the removed server held"}. Taking the hash modulo the server count moved {share(r.moduloMoved)}.</Note>
          <Bar label="Moved on the ring" value={r.ringMoved} max={KEYS.length} text={share(r.ringMoved)} tone="bg-good" /><Bar label="Moved with modulo" value={r.moduloMoved} max={KEYS.length} text={share(r.moduloMoved)} tone="bg-warn" />
          <p className="text-sm text-soft">The thin outer line marks parts of the ring that changed hands.</p>
        </div>
      </div>
      <div><h3 className="font-medium">Keys held by each server</h3><p className="text-sm text-soft">An even share is {Math.round(fair)}. More points per server bring the loads closer to it. Select a server to see its arcs.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{after.map((x) => <button key={x} type="button" aria-pressed={x === picked} onClick={() => setPicked(x)} className={`well text-left ${x === picked ? "border-accent" : ""}`}><Bar label={x} value={r.load[x]} max={Math.max(...Object.values(r.load))} text={`${r.load[x]} (${r.load[x] >= fair ? "+" : ""}${Math.round((100 * r.load[x]) / fair - 100)}%)`} /></button>)}</div></div>
    </Frame>
  );
}
