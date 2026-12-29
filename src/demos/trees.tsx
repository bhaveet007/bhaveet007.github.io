"use client";
import { useMemo, useState } from "react";
import { Note, Slider, Stat } from "@/components/ui";
import { Frame } from "./shared-problem-solving.tsx";
import { empty, insert, levels, path, scan, type Tree } from "./shared-trees.ts";
const FIRST = [42, 17, 68, 25, 91, 8, 55, 33, 74, 12, 60], build = (max: number) => FIRST.reduce(insert, empty(max));
export default function Demo() {
  const [t, setT] = useState<Tree>(() => build(3)), [key, setKey] = useState(50), [from, setFrom] = useState(30), [last, setLast] = useState("Eleven keys are in the tree. Insert more to watch full nodes split.");
  const rows = useMemo(() => levels(t), [t]), route = useMemo(() => path(t, key).map((n) => n.id), [t, key]), found = path(t, key).at(-1)!.keys.includes(key), range = scan(t, from, from + 20), count = rows.at(-1)!.reduce((s, n) => s + n.keys.length, 0);
  const add = (k: number) => {
    const next = insert(t, k), splits = next.fresh.length - (levels(next).length - rows.length);
    if (levels(next).at(-1)!.reduce((s, n) => s + n.keys.length, 0) === count) return setLast(`${k} is already in the tree.`);
    setT(next); setKey(k);
    setLast(!splits ? `${k} fitted into its leaf. Nothing split.` : `${k} overfilled its leaf. ${splits} node${splits > 1 ? "s" : ""} split${levels(next).length > rows.length ? ", including the root, so the tree grew one level taller from the top" : " and a separator went up to the parent"}.`);
  };
  // Walks 1..99 in jumps that share no factor with 99, so the suggestions spread out and eventually cover every key.
  const suggest = () => { const have = new Set(rows.at(-1)!.flatMap((n) => n.keys)); for (let i = 1, k = key; i < 100; i++) { k = ((k + 37 - 1) % 99) + 1; if (!have.has(k)) return k; } return null; };
  return (
    <Frame title="Insert into a B+ tree and watch nodes split" foot="A working B+ tree in your browser. Real databases use the same shape with hundreds of keys in each node, one node to a disk page.">
      <div className="grid items-end gap-x-8 gap-y-3 sm:grid-cols-2"><Slider label="Key" value={key} min={1} max={99} onChange={setKey} /><Slider label="Most keys in a node (starts again)" value={t.max} min={2} max={5} onChange={(m) => { setT(build(m)); setLast(`Rebuilt with room for ${m} keys in each node.`); }} /></div>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-main" onClick={() => add(key)}>Insert {key}</button><button type="button" className="btn" disabled={count >= 45} onClick={() => { const k = suggest(); if (k) add(k); }}>Insert another key</button><button type="button" className="btn" onClick={() => { setT(build(t.max)); setLast("Back to the first eleven keys."); }}>Reset</button></div>
      <Note>{last}</Note>
      <div className="space-y-4">{rows.map((row, i) => { const leaf = i === rows.length - 1; return (
        <div key={rows.length - i}><h3 className="mb-1 text-center text-sm text-soft">{leaf ? "Leaves, linked left to right" : i === 0 ? "Root" : "Inner nodes"}</h3><ol className="flex flex-wrap justify-center gap-2">{row.map((n) => { const on = route.includes(n.id), fresh = t.fresh.includes(n.id), read = leaf && range.leaves.includes(n.id); return (
          <li key={n.id} className={`rounded-md border px-1 pb-1 pt-1.5 text-center font-mono text-sm ${on ? "border-accent bg-accent/15" : "border-line bg-bg"}`}><span className="flex">{n.keys.map((k) => <span key={k} className={`min-w-8 border-r border-line px-1 last:border-0 ${leaf && k === key ? "font-bold underline" : ""} ${leaf && range.keys.includes(k) ? "text-good" : ""}`}>{k}</span>)}</span><span className="block font-sans text-[11px] leading-4 text-soft">{[on && "path", fresh && "new", read && "scanned"].filter(Boolean).join(", ") || " "}</span></li>); })}</ol></div>); })}</div>
      <div className="grid gap-6 border-t border-line pt-5 md:grid-cols-2">
        <div><Slider label="Range scan from" value={from} min={1} max={79} onChange={setFrom} /><p className="mt-2 text-sm">Keys {from} to {from + 20}: <span className="font-mono text-good">{range.keys.join(", ") || "none"}</span>. One walk down, then {range.leaves.length} {range.leaves.length === 1 ? "leaf" : "leaves"} read by following links.</p></div>
        <dl className="grid grid-cols-3 content-start gap-4"><Stat label="Keys" value={count} /><Stat label="Levels" value={rows.length} /><Stat label={`Reads to find ${key}`} value={`${route.length}, ${found ? "found" : "absent"}`} /></dl></div>
    </Frame>
  );
}
