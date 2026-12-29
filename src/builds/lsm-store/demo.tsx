"use client";
import { motion } from "framer-motion";
import { Pause, Play, Power, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { Choice, Note, Slider, useClock, useStill } from "@/components/ui";
import { amplification, FANOUT, limit, releaseSnapshot, takeSnapshot, type Look, type Store, type Strategy, type SyncMode } from "./engine.ts";
import type { Table } from "./format.ts";
import { change, createSession, cutPower, KEYS, keyName, look, lookRange, lookups, restorePower, show, SIDES, write, type Cut, type Found, type Report, type Session } from "./session.ts";

const START = 1180, FIRST_KEY = 413;
const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`, s1 = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fresh = () => { const s = createSession(77, START); return { s, found: look(s, "levelled", keyName(FIRST_KEY)) as Found | null }; };
const NAMES: Record<Strategy, string> = { levelled: "Levelled", tiered: "Tiered" };
const RESULT: Record<Look["result"], { text: string; box: string; tone: string }> = {
  range: { text: "outside its key range", box: "border-line bg-raised opacity-50", tone: "text-soft" },
  bloom: { text: "skipped by its Bloom filter", box: "border-accent2 border-dashed bg-accent2/15", tone: "text-accent2" },
  miss: { text: "read from disk, key not there", box: "border-warn bg-warn/25", tone: "text-warn" },
  found: { text: "read from disk, found", box: "border-good bg-good/30", tone: "text-good" },
};

export default function LsmDemo() {
  const still = useStill(), [{ s, found }, setAll] = useState(fresh), [on, setOn] = useState(false), [k, setK] = useState<Strategy>("levelled"), [key, setKey] = useState(FIRST_KEY);
  const act = (fn: (x: Session) => Found | null | void) => setAll((a) => { let f: Found | null | void = null; const next = change(a.s, (x) => { f = fn(x); }); return { s: next, found: f ?? null }; });
  const ref = useClock<HTMLDivElement>(on && !s.cut, 650, () => act((x) => { write(x, 6); lookups(x, 3); }));
  const store = s.sides[k].store, cut = s.cut?.[k] ?? null, report = s.report?.[k] ?? null, off = cut !== null;
  const both = (fn: (st: Store) => void) => act((x) => { for (const side of SIDES) fn(x.sides[side].store); });
  const read = (n: number) => { setOn(false); setKey(n); act((x) => look(x, k, keyName(n))); };
  const held = store.snapshots[0];
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn" disabled={off} onClick={() => setOn(!on)}>{on && !off ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{on && !off ? "Stop writing" : "Keep writing"}</button>
        <button type="button" className="btn" disabled={off} onClick={() => act((x) => write(x, 10))}>Write 10</button>
        <button type="button" className="btn" disabled={off} onClick={() => act((x) => write(x, 200, true))}>Write 200</button>
        {off ? <button type="button" className="btn btn-main" onClick={() => act(restorePower)}><Power size={16} aria-hidden />Turn the power on</button>
          : <button type="button" className="btn btn-main" onClick={() => { setOn(false); act(cutPower); }}><Power size={16} aria-hidden />Cut the power</button>}
        <button type="button" className="btn sm:ml-auto" onClick={() => { setAll(fresh()); setOn(false); setKey(FIRST_KEY); }}><RotateCcw size={16} aria-hidden />Reset</button>
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div><h3 className="mb-2 text-sm font-medium">Sync the log to disk</h3><Choice<SyncMode> label="Sync the log to disk" value={store.opts.sync} options={[{ id: "each", label: "Every write" }, { id: "batch", label: "Every 8" }, { id: "never", label: "Never" }]} onChange={(v) => { if (!off) both((x) => { x.opts.sync = v; }); }} />
          <p className="mt-2 text-sm text-soft">{{ each: "Slowest. A confirmed write is always safe.", batch: "Fewer syncs. Up to 7 confirmed writes can be lost.", never: "Fastest. Everything still in memory can be lost." }[store.opts.sync]}</p></div>
        <div><h3 className="mb-2 text-sm font-medium">How files are merged</h3><Choice<Strategy> label="How files are merged" value={k} options={SIDES.map((id) => ({ id, label: NAMES[id] }))} onChange={(v) => { setK(v); if (!off) setAll((a) => { let f: Found | null = null; const next = change(a.s, (x) => { if (a.found && "key" in a.found) f = look(x, v, a.found.key); }); return { s: next, found: f }; }); }} />
          <p className="mt-2 text-sm text-soft">{k === "levelled" ? "Below level 0, files in a level never overlap. Reads check at most one per level." : "Whole runs pile up and are merged four at a time. Less rewriting, more files to check."}</p></div>
      </div>

      <div className="mt-6">{off ? <Dead cut={cut} store={store} /> : <Levels store={store} found={found} still={still} />}</div>
      <div className="mt-4"><Status store={store} cut={cut} report={report} /></div>

      <div className="mt-6 grid gap-6 border-t border-line pt-5 lg:grid-cols-2">
        <section aria-label="Read a key" className="min-w-0">
          <h3 className="font-medium">Follow a read</h3>
          <p className="text-sm text-soft">Only even keys are ever written, so an odd key is never there.</p>
          <div className="mt-2"><Slider label="Key" value={key} min={0} max={KEYS - 1} onChange={setKey} /></div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn" disabled={off} onClick={() => read(key)}>Read {keyName(key)}</button>
            <button type="button" className="btn" disabled={off} onClick={() => read((key * 7 + 212) % KEYS | 1)}>Read a missing key</button>
            <button type="button" className="btn" disabled={off} onClick={() => { setOn(false); act((x) => lookRange(x, k, key, 40)); }}>Scan 40 keys from here</button>
          </div>
          <label className="mt-3 flex items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-accent" disabled={off} checked={store.opts.bloom} onChange={(e) => { const v = e.target.checked; both((x) => { x.opts.bloom = v; }); }} />Use Bloom filters</label>
          <label className="mt-2 flex items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-accent" disabled={off} checked={held !== undefined} onChange={(e) => { const v = e.target.checked; both((x) => { if (v) takeSnapshot(x); else for (const q of [...x.snapshots]) releaseSnapshot(x, q); }); }} /><span>Hold a snapshot{held !== undefined && <span className="text-soft"> of write {held}. Reads show both values.</span>}</span></label>
          <Answer found={found} />
        </section>
        <Compare s={s} off={off} shown={k} />
      </div>
      <p className="mt-6 text-sm text-soft">The engine writes real bytes, checksums and filters in your browser. The disk under it is simulated, so the power can be cut safely.</p>
    </div>
  );
}

function Levels({ store, found, still }: { store: Store; found: Found | null; still: boolean }) {
  const deepest = Math.max(2, ...store.tables.map((t) => t.level)), tiered = store.opts.strategy === "tiered", at = found === null ? null : +("key" in found ? found.key : found.from).slice(1);
  const pending = store.seq - store.durable, box = (t: Table) => {
    if (found && "key" in found) { const l = found.now.looks.find((x) => x.table === t.id); return l ? RESULT[l.result] : { text: "not needed", box: "border-line bg-raised opacity-50", tone: "text-soft" }; }
    if (found) return found.tables.includes(t.id) ? { text: "part of the scan", box: "border-good bg-good/30", tone: "" } : { text: "outside the scan", box: "border-line bg-raised opacity-50", tone: "" };
    return store.last?.outputs.includes(t.id) ? { text: "just written", box: "border-accent bg-accent/45", tone: "" } : { text: "", box: "border-data bg-data/20", tone: "" };
  };
  return (
    <section aria-label="Where the data is" className="space-y-1.5">
      <Shelf name="Memory" detail={`${s1(store.mem.length, "write")}, ${pending ? `${pending} not synced` : "all in the log"}`}>
        <div className="flex h-8 overflow-hidden rounded border border-line bg-bg" role="img" aria-label={`Memory is ${Math.round((store.memBytes / store.opts.memtable) * 100)} percent full`}>
          <div className="bg-accent/40 transition-[width]" style={{ width: `${(store.memBytes / store.opts.memtable) * 100 * (1 - pending / Math.max(1, store.mem.length))}%` }} />
          <div className="bg-warn/40 transition-[width]" style={{ width: `${(store.memBytes / store.opts.memtable) * 100 * Math.min(1, pending / Math.max(1, store.mem.length))}%` }} /></div>
      </Shelf>
      {Array.from({ length: deepest + 1 }, (_, l) => {
        const here = store.tables.filter((t) => t.level === l), size = here.reduce((n, t) => n + t.bytes, 0), lanes = tiered || l === 0;
        return (
          <Shelf key={l} name={`${tiered ? "Tier" : "Level"} ${l}`} detail={lanes ? `${here.length} of ${FANOUT} ${tiered ? "runs" : "files"}, ${kb(size)}` : `${kb(size)} of ${kb(limit(store, l))}`}>
            <div className="relative overflow-hidden rounded border border-line bg-bg" style={{ height: lanes ? FANOUT * 20 + 6 : 34 }}>
              {here.map((t, i) => { const left = +t.min.slice(1) / KEYS, width = Math.max(0.012, (+t.max.slice(1) - +t.min.slice(1)) / KEYS), b = box(t); return (
                <motion.div key={t.id} initial={still ? false : { opacity: 0, y: -18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="absolute" style={{ left: `${left * 100}%`, width: `${width * 100}%`, top: lanes ? 4 + (here.length - 1 - i) * 20 : 4, height: lanes ? 17 : 24 }}>
                  <div title={`Table ${t.id}, ${t.min} to ${t.max}, ${s1(t.count, "row")}, ${t.bytes} bytes${b.text ? `, ${b.text}` : ""}`} className={`flex h-full items-center overflow-hidden rounded-sm border px-1 font-mono text-[11px] leading-none ${b.box}`}><span className={width < 0.1 ? "hidden sm:inline" : ""}>{width > 0.035 ? t.id : ""}</span></div>
                </motion.div>); })}
              {at !== null && <div aria-hidden className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `${(at / KEYS) * 100}%` }} />}
            </div>
          </Shelf>);
      })}
      <Shelf name="" detail=""><div className="flex justify-between font-mono text-[12px] text-soft"><span>{keyName(0)}</span><span>key range</span><span>{keyName(KEYS - 1)}</span></div></Shelf>
    </section>
  );
}
const Shelf = ({ name, detail, children }: { name: string; detail: string; children: React.ReactNode }) => (
  <div className="grid gap-x-4 gap-y-0.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center"><div className="flex justify-between gap-2 text-sm sm:block"><span className="font-medium">{name}</span><span className="block text-[13px] tabular-nums text-soft">{detail}</span></div>{children}</div>
);

function Dead({ cut, store }: { cut: Cut; store: Store }) {
  const live = new Set(["manifest", `log-${store.wal}`, ...store.tables.map((t) => `table-${t.id}`)]);
  return (
    <section aria-label="What is left on the disk" className="rounded-lg border border-dashed border-bad p-4">
      <h3 className="font-medium text-bad">Power is off. Memory is gone.</h3>
      <p className="mt-1 text-sm">The disk was {cut.doing} when it stopped. {cut.torn ? `${s1(cut.torn, "byte")} of unsynced data never reached it.` : "Everything written so far had reached it."}</p>
      <ul className="mt-3 flex flex-wrap gap-2">{cut.files.map((f) => { const known = live.has(f.name), hit = cut.doing.endsWith(` ${f.name}`); return <li key={f.name} className={`rounded border px-2 py-1 font-mono text-[12px] ${hit ? "border-bad text-bad" : known ? "border-line" : "border-warn border-dashed text-warn"}`}>{f.name}, {f.bytes} B{hit ? ", interrupted" : known ? "" : ", unfinished"}</li>; })}</ul>
    </section>
  );
}

function Status({ store, cut, report }: { store: Store; cut: Cut | null; report: Report | null }) {
  if (cut) return <Note tone="border-bad">Clients had been told that {cut.acked} writes were saved. Turn the power on to see how many really were.</Note>;
  if (report) return (
    <Note tone={report.lost ? "border-bad" : "border-good"}><span className={`font-medium ${report.lost ? "text-bad" : "text-good"}`}>{report.lost ? `${s1(report.lost, "confirmed write")} lost.` : "No confirmed write was lost."}</span> Recovery replayed {s1(report.replayed, "write")} from the log, trimmed {s1(report.tornBytes, "torn byte")} and removed {s1(report.orphans, "leftover file")}. {report.correct ? `All ${report.keys} keys match what was written${report.lost ? " up to that point" : ""}.` : "Some keys do not match."}</Note>);
  const l = store.last;
  if (!l) return <Note>Everything was rebuilt from disk.</Note>;
  if (l.kind === "flush") return <Note>Memory filled up, so it was saved as table {l.outputs[0]} in {store.opts.strategy === "tiered" ? "tier" : "level"} 0 and the log was cleared.</Note>;
  return <Note>Last merge: {s1(l.inputs.length, "table")} became {s1(l.outputs.length, "table")} in {store.opts.strategy === "tiered" ? "tier" : "level"} {l.to}. {l.dropped ? `${s1(l.dropped, "old version")} dropped.` : "Nothing could be dropped."}</Note>;
}

function Answer({ found }: { found: Found | null }) {
  if (!found) return <p className="mt-4 min-h-40 text-sm text-soft">Read a key to see which tables were checked.</p>;
  if (!("key" in found)) return <div className="mt-4 min-h-40 text-sm" role="status"><p>Merged {s1(found.tables.length, "table")} and memory in key order, and found {s1(found.rows.length, "key")}.</p><p className="mt-2 break-words font-mono text-[13px] text-soft">{found.rows.slice(0, 12).map((r) => `${r.key}=${show(r.value)}`).join("  ")}{found.rows.length > 12 ? "  and more" : ""}</p></div>;
  const { now, then } = found, count = (r: Look["result"]) => now.looks.filter((x) => x.result === r).length, reads = count("miss") + count("found");
  return (
    <div className="mt-4 min-h-40 text-sm" role="status">
      <p><span className="font-mono">{found.key}</span> is <span className="font-medium">{now.deleted ? "deleted" : show(now.value)}</span>{now.source === "memory" ? ", found in memory." : `. ${s1(reads, "disk read")}, ${count("bloom")} avoided by filters.`}{then && <> In the snapshot it is <span className="font-medium">{then.deleted ? "deleted" : show(then.value)}</span>.</>}</p>
      <ol className="mt-2 space-y-0.5">{now.looks.filter((l) => l.result !== "range").map((l) => <li key={l.table}><span className="font-mono text-[13px] text-soft">Table {l.table}</span> <span className={RESULT[l.result].tone}>{RESULT[l.result].text}</span></li>)}</ol>
      {count("range") > 0 && <p className="mt-1 text-soft">{s1(count("range"), "table")} did not cover this key.</p>}
    </div>
  );
}

function Compare({ s, off, shown }: { s: Session; off: boolean; shown: Strategy }) {
  // With the power off the files may be half written, so there is nothing sound to measure.
  const both = useMemo(() => (off ? null : { levelled: amplification(s.sides.levelled.store), tiered: amplification(s.sides.tiered.store) }), [s, off]);
  const rows = [["write", "Bytes written per byte saved"], ["read", "Disk blocks read per lookup"], ["space", "Bytes stored per live byte"]] as const;
  return (
    <section aria-label="Cost of each strategy" className="min-w-0">
      <h3 className="font-medium">What each strategy costs</h3>
      <p className="text-sm text-soft">Same writes and lookups for both, counted at the disk. Lower is better.</p>
      {!both ? <p className="mt-4 text-sm text-soft">Measured again when the power is on.</p> : <dl className="mt-4 space-y-4">{rows.map(([id, label]) => { const top = Math.max(both.levelled[id], both.tiered[id], 0.01); return (
        <div key={id}><dt className="text-sm">{label}</dt>{SIDES.map((k) => <dd key={k} className="mt-1 grid grid-cols-[4.5rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm"><span className={k === shown ? "" : "text-soft"}>{NAMES[k]}</span><span className="h-3 rounded-sm bg-bg"><span className={`block h-full rounded-sm ${k === "levelled" ? "bg-data" : "bg-accent2"}`} style={{ width: `${(both[k][id] / top) * 100}%` }} /></span><span className="text-right tabular-nums">{both[k][id].toFixed(2)}</span></dd>)}</div>); })}</dl>}
    </section>
  );
}
