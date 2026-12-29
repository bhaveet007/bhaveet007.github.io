"use client";
import { useState } from "react";
import { advance, create, DB_MS, live, read, remaining, stampede, write, type WriteMode } from "@/simulations/cache.ts";
import { Choice, Note, Slider, Stat, useClock } from "../ui";
const MODES: { id: WriteMode; label: string }[] = [{ id: "invalidate", label: "Delete the key" }, { id: "through", label: "Write-through" }, { id: "none", label: "Do nothing" }];
export function CacheLab() {
  const [c, setC] = useState(() => create(10)), [mode, setMode] = useState<WriteMode>("invalidate"), [single, setSingle] = useState<"off" | "on">("off");
  const ref = useClock<HTMLDivElement>(true, 1000, () => setC((x) => advance(x, 1)));
  const e = live(c), reads = c.hits + c.misses, fromDb = c.last?.from === "PostgreSQL";
  const card = (name: string, line: string, on: boolean) => <div className={`well flex-1 transition-colors ${on ? "border-accent" : ""}`}><span className="block font-medium">{name}</span><span className="text-sm tabular-nums text-soft">{line}</span></div>;
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">{card("Client", c.last ? `Got ₹${c.last.value} in ${c.last.ms} ms` : "Hasn't asked yet", !!c.last)}<span aria-hidden className="text-center text-soft max-sm:rotate-90">→</span>
        {card("Redis", e ? `₹${e.value}, expires in ${remaining(c)} s` : "Empty", !!c.last)}<span aria-hidden className="text-center text-soft max-sm:rotate-90">→</span>{card("PostgreSQL", `₹${c.db}, read ${c.dbReads} times`, fromDb)}</div>
      <div className="mt-5"><Note tone={c.last?.stale ? "border-warn" : undefined}>{c.note}</Note></div>
      <div className="mt-5 flex flex-wrap gap-2"><button type="button" className="btn btn-main" onClick={() => setC(read(c))}>Run the query</button><button type="button" className="btn" onClick={() => setC(write(c, mode))}>Change the price</button>
        <button type="button" className="btn" onClick={() => setC(stampede(c, 50, single === "on"))}>Send 50 readers at once</button><button type="button" className="btn" disabled={!e} onClick={() => setC({ ...c, entry: null, note: "The key was deleted. The next read goes to PostgreSQL." })}>Delete the key</button><button type="button" className="btn" onClick={() => setC(create(c.ttl))}>Reset</button></div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Slider label="Time to live (next write)" value={c.ttl} min={3} max={30} unit=" s" onChange={(ttl) => setC({ ...c, ttl })} />
        <div><p className="label mb-2">After a price change</p><Choice label="After a price change" value={mode} options={MODES} onChange={setMode} /></div>
        <div><p className="label mb-2">Single-flight protection</p><Choice label="Single-flight protection" value={single} options={[{ id: "off", label: "Off" }, { id: "on", label: "On" }]} onChange={setSingle} /></div></div>
      <div className="mt-6 grid items-end gap-6 border-t border-line pt-5 lg:grid-cols-[auto_1fr]"><dl className="grid grid-cols-3 gap-6"><Stat label="Hit ratio" value={reads ? `${Math.round((c.hits / reads) * 100)}%` : "–"} /><Stat label="Hits / misses" value={`${c.hits} / ${c.misses}`} /><Stat label="Database reads" value={c.dbReads} /></dl>
        <div><p className="label">Latency of your last 12 queries</p><ol className="mt-2 flex h-16 items-end gap-0.5">{c.history.map((r, i) => <li key={i} title={`${r.ms} ms from ${r.from}`} className="flex h-full w-8 flex-col justify-end text-center text-[12px] tabular-nums text-soft">{r.ms}<span className="rounded-t bg-accent" style={{ height: `${Math.max(4, (r.ms / (DB_MS + 2)) * 40)}px` }} /></li>)}</ol></div></div>
      <p className="mt-4 text-sm text-soft">Latencies are illustrative, not production measurements.</p>
    </div>
  );
}
