"use client";
import { useState } from "react";
import { Note, Slider } from "@/components/ui";
import { walk } from "./shared-api-design.ts";
export default function Pagination() {
  const [size, setSize] = useState(5), [added, setAdded] = useState(2), [removed, setRemoved] = useState(0);
  const lists = [{ id: "offset", name: "Offset", call: (p: number) => `?offset=${p * size}&limit=${size}`, w: walk("offset", size, added, removed) }, { id: "cursor", name: "Cursor", w: walk("cursor", size, added, removed), call: (p: number, last?: number) => `?${p ? `before=${last}&` : ""}limit=${size}` }], bad = lists[0].w;
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Read three pages while the list is changing</h2>
      <p className="mt-1 text-sm text-soft">Orders are listed newest first, starting at #40. Between requests, new orders arrive and some recent ones are deleted.</p>
      <div className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-3"><Slider label="Page size" value={size} min={3} max={8} onChange={setSize} /><Slider label="Added between pages" value={added} min={0} max={4} onChange={setAdded} /><Slider label="Deleted between pages" value={removed} min={0} max={3} onChange={setRemoved} /></div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">{lists.map(({ id, name, call, w }) => (
        <section key={id} className="well" aria-label={`${name} pagination`}><h3 className="font-medium">{name}</h3>
          <ol className="mt-2 space-y-3">{w.pages.map((page, p) => <li key={p}><p className="break-all font-mono text-[13px] text-soft">GET /orders{call(p, w.pages[p - 1]?.at(-1)?.id)}</p><ul className="mt-1 flex flex-wrap gap-1.5">{page.map((r) => <li key={r.id} className={`min-w-11 rounded border px-1.5 py-1 text-center text-[13px] leading-tight tabular-nums ${r.again ? "border-warn bg-warn/15" : "border-line bg-raised"}`}>#{r.id}{r.again && <span className="block text-[11px]">again</span>}</li>)}</ul></li>)}</ol>
          <p className="mt-3 text-sm">Shown twice: <span className={w.repeats ? "text-warn" : "text-good"}>{w.repeats}</span>. Never shown: <span className={w.missed.length ? "text-bad" : "text-good"}>{w.missed.length ? w.missed.map((n) => `#${n}`).join(", ") : "none"}</span></p>
        </section>))}</div>
      <div className="mt-5"><Note tone={bad.repeats || bad.missed.length ? "border-warn" : "border-good"}>{added > removed ? "New rows push old ones down, so the next offset lands on rows already read." : removed > added ? "Deleted rows pull later ones up, so the next offset jumps over rows nobody has seen." : added ? "Additions and deletions cancel out here, so the offset happens to land correctly. That is luck." : "Nothing changes between requests, so both methods agree."} The cursor continues below the last ID it saw, so its place does not move.</Note></div>
      <p className="mt-3 text-sm text-soft">The cursor still does not show orders that arrive above the starting point. A refresh from the top does that.</p>
    </div>
  );
}
