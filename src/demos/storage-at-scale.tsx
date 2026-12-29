"use client";
import { useState } from "react";
import { Note, Slider, Stat } from "@/components/ui";
import { decode, encode } from "./shared-storage-at-scale";

const hex = (s: Uint8Array) => Array.from(s, (b) => b.toString(16).padStart(2, "0")).join(" ");
const COPIES = 3;

export default function ErasureCoding() {
  const [text, setText] = useState("Lose a few of these shards and this sentence still comes back."), [k, setK] = useState(6), [m, setM] = useState(3), [lost, setLost] = useState<number[]>([1, 4, 7]);
  const data = new TextEncoder().encode(text), shards = encode(data, k, m), total = k + m, gone = lost.filter((i) => i < total);
  const bytes = decode(shards.map((s, i) => (gone.includes(i) ? null : s)), k, data.length), rebuilt = bytes && new TextDecoder().decode(bytes);
  const toggle = (i: number) => setLost(gone.includes(i) ? gone.filter((x) => x !== i) : [...gone, i]);
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-xl font-semibold">Lose some disks, keep the data</h2>
      <p className="mt-1 max-w-[44rem] text-soft">The text is cut into {k} data shards and {m} parity {m === 1 ? "shard is" : "shards are"} computed from them. Press a shard to fail its disk.</p>
      <label className="mt-5 block text-sm"><span className="text-soft">Text to store</span><input className="well mt-1 min-h-11 w-full text-base" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} /></label>
      <div className="mt-4 grid gap-5 sm:grid-cols-2"><Slider label="Data shards" value={k} min={2} max={6} onChange={setK} /><Slider label="Parity shards" value={m} min={1} max={4} onChange={setM} /></div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" role="group" aria-label="Shards">{shards.map((s, i) => { const dead = gone.includes(i); return (
        <button key={i} type="button" aria-pressed={dead} onClick={() => toggle(i)} className={`min-w-0 rounded-lg border p-3 text-left hover:border-accent ${dead ? "border-dashed border-bad" : i < k ? "border-data/60 bg-data/10" : "border-dist/60 bg-dist/10"}`}>
          <span className="block text-sm font-medium">{i < k ? `Data ${i + 1}` : `Parity ${i - k + 1}`}</span>
          <span className={`block text-[13px] ${dead ? "text-bad" : "text-soft"}`}>{dead ? "lost, press to restore" : "stored"}</span>
          <span className="block truncate font-mono text-[12px] text-soft" aria-hidden>{dead ? "·· ·· ··" : hex(s)}</span>
        </button>); })}</div>
      <div className="mt-5"><Note tone={bytes ? "border-good" : "border-bad"}>{bytes ? <><span className="text-good">Rebuilt from {k} of the {total - gone.length} shards left:</span> <span className="break-words">{rebuilt || "(empty text)"}</span></> : <><span className="text-bad">Cannot rebuild.</span> {total - gone.length} shards are left and {k} are needed. Restore one to get the text back.</>}</Note></div>
      <table className="mt-5 w-full text-left text-sm tabular-nums">
        <caption className="sr-only">Erasure coding compared with keeping three copies</caption>
        <thead className="text-soft"><tr><th className="py-2 pr-3 font-normal">Method</th><th className="py-2 pr-3 font-normal">Stored per byte</th><th className="py-2 pr-3 font-normal">Any losses survived</th><th className="py-2 font-normal">Read to repair one</th></tr></thead>
        <tbody><tr className="border-t border-line"><th className="py-2 pr-3 font-medium">{k} + {m} coding</th><td className="pr-3">{(total / k).toFixed(2)}×</td><td className="pr-3">{m}</td><td>{k} shards</td></tr>
          <tr className="border-t border-line"><th className="py-2 pr-3 font-medium">{COPIES} copies</th><td className="pr-3">{COPIES.toFixed(2)}×</td><td className="pr-3">{COPIES - 1}</td><td>1 copy</td></tr></tbody>
      </table>
      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5"><Stat label={`1,000 TB of data, ${k} + ${m}`} value={`${Math.round((total / k) * 1000).toLocaleString("en-IN")} TB`} /><Stat label="1,000 TB of data, 3 copies" value={`${(COPIES * 1000).toLocaleString("en-IN")} TB`} /></dl>
      <p className="mt-3 text-sm text-soft">Real Reed-Solomon arithmetic running in your browser. The disks are simulated. Repair costs more reading than copying does, which is why busy data is often still replicated.</p>
    </div>
  );
}
