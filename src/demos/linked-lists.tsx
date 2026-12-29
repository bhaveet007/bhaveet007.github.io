"use client";
import { ArrowLeftRight } from "lucide-react";
import { useState } from "react";
import { Choice, Note, Slider, Stat } from "@/components/ui";
import { create, HEAD, order, read, size, TAIL, write, type Lru } from "./shared-linked-lists.ts";
import { Frame } from "./shared-problem-solving.tsx";
const KEYS = ["A", "B", "C", "D", "E", "F", "G", "H"], fill = (cap: number) => ["A", "B", "C", "D"].reduce((c, k, i) => write(c, k, `v${i + 1}`), create(cap));
const name = (k: string) => (k === HEAD ? "head" : k === TAIL ? "tail" : k);
export default function Demo() {
  const [c, setC] = useState<Lru>(() => read(fill(4), "B")), [mode, setMode] = useState<"get" | "put">("get"), [n, setN] = useState(5), list = order(c);
  const press = (k: string) => { if (mode === "get") setC(read(c, k)); else { setC(write(c, k, `v${n}`)); setN(n + 1); } };
  return (
    <Frame title="A least recently used cache, built from a map and a linked list" foot="The map and the doubly linked list are real structures in your browser. The values are invented.">
      <div className="flex flex-wrap items-end justify-between gap-4"><Choice label="Operation" value={mode} options={[{ id: "get", label: "Read a key" }, { id: "put", label: "Write a key" }]} onChange={setMode} /><div className="w-full sm:w-64"><Slider label="Room for" value={c.cap} min={2} max={6} unit=" entries" onChange={(cap) => { setC(fill(cap)); setN(5); }} /></div></div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={mode === "get" ? "Read" : "Write"}>{KEYS.map((k) => <button key={k} type="button" className="btn font-mono" aria-label={`${mode === "get" ? "Read" : "Write"} ${k}${c.map.has(k) ? ", cached" : ", not cached"}`} onClick={() => press(k)}>{k}<span aria-hidden className={`size-2 rounded-full ${c.map.has(k) ? "bg-good" : "border border-soft"}`} /></button>)}</div>
      <p className="text-sm text-soft">A filled dot means the key is in the cache.</p>
      <Note>{c.note}</Note>
      <div><h3 className="font-medium">Linked list, most recent first</h3>
        <ol className="mt-3 flex flex-wrap items-center gap-2 font-mono text-sm"><li className="rounded-md border border-dashed border-line px-3 py-2 text-soft">head</li>{list.map((k, i) => <li key={k} className="flex items-center gap-2"><ArrowLeftRight size={16} aria-hidden className="text-soft" /><span className={`rounded-md border px-3 py-2 ${i === 0 ? "border-accent bg-accent/15" : i === list.length - 1 && size(c) === c.cap ? "border-warn bg-warn/15" : "border-line bg-bg"}`}>{k}<span className="ml-2 text-soft">{c.map.get(k)!.value}</span>{i === list.length - 1 && size(c) === c.cap && <span className="ml-2 font-sans text-xs text-soft">next out</span>}</span></li>)}<li className="flex items-center gap-2"><ArrowLeftRight size={16} aria-hidden className="text-soft" /><span className="rounded-md border border-dashed border-line px-3 py-2 text-soft">tail</span></li></ol></div>
      <div className="grid gap-6 md:grid-cols-[1fr_auto]">
        <div><h3 className="font-medium">Map, in no useful order</h3><table className="mt-2 w-full text-left font-mono text-sm"><thead className="font-sans text-soft"><tr>{["Key", "Value", "Before it", "After it"].map((h) => <th key={h} className="py-1 font-normal">{h}</th>)}</tr></thead><tbody>{[...c.map].filter(([k]) => k !== HEAD && k !== TAIL).sort(([a], [b]) => a.localeCompare(b)).map(([k, e]) => <tr key={k} className="border-t border-line"><td className="py-1.5">{k}</td><td>{e.value}</td><td className="text-soft">{name(e.prev)}</td><td className="text-soft">{name(e.next)}</td></tr>)}</tbody></table></div>
        <dl className="grid grid-cols-3 content-start gap-6"><Stat label="Hits" value={c.hits} /><Stat label="Misses" value={c.misses} /><Stat label="Pointer writes" value={c.writes} /></dl>
      </div>
      <p className="text-sm text-soft">The last operation changed at most six pointers. That number stays the same whether the cache holds four entries or four million.</p>
    </Frame>
  );
}
