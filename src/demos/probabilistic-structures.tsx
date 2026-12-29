"use client";
import { useMemo, useState } from "react";
import { Slider, Stat } from "@/components/ui";
import { bloom, bloomTheory, countMin, hyperLogLog, stream, tally } from "./shared-probabilistic-structures.ts";
import { Bar, Frame } from "./shared-problem-solving.tsx";
const ABSENT = Array.from({ length: 4000 }, (_, i) => `never-seen-${i}`), show = (n: number) => Math.round(n).toLocaleString("en-GB"), size = (bytes: number) => (bytes < 1024 ? `${bytes} bytes` : `${(bytes / 1024).toFixed(1)} KB`), pct = (x: number) => `${(100 * x).toFixed(1)}%`;
export default function Demo() {
  const [k, setK] = useState(10), [m, setM] = useState(13), [hashes, setHashes] = useState(3), [w, setW] = useState(7), [depth, setDepth] = useState(3), [p, setP] = useState(7);
  const items = useMemo(() => stream(k * 1000), [k]), truth = useMemo(() => tally(items), [items]), top = useMemo(() => [...truth].sort((a, b) => b[1] - a[1]), [truth]);
  const filter = useMemo(() => bloom(truth.keys(), 2 ** m, hashes), [truth, m, hashes]), wrong = useMemo(() => ABSENT.filter(filter.has).length / ABSENT.length, [filter]), full = useMemo(() => filter.cells.reduce((a, b) => a + b, 0) / filter.cells.length, [filter]);
  const sketch = useMemo(() => countMin(items, 2 ** w, depth), [items, w, depth]), over = useMemo(() => top.reduce((s, [x, n]) => s + sketch.estimate(x) - n, 0) / top.length, [sketch, top]);
  const log = useMemo(() => hyperLogLog(truth.keys(), p), [truth, p]), off = log.estimate / truth.size - 1, picks = [0, 1, 2, 200].filter((i) => i < top.length).map((i) => top[i]), tall = Math.max(...picks.map(([x]) => sketch.estimate(x)));
  return (
    <Frame title="Three small structures against the exact answer" foot="The stream is generated in your browser, with a few popular pages and many rare ones. Exact answers come from an ordinary map, which is what these structures let you avoid. Sizes count only the bits, counters or registers.">
      <div className="grid items-end gap-6 md:grid-cols-2"><Slider label="Page views in the stream" value={k} min={1} max={30} unit=",000" onChange={setK} /><dl className="grid grid-cols-2 gap-4"><Stat label="Views" value={show(items.length)} /><Stat label="Different pages, exact" value={show(truth.size)} /></dl></div>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="well min-w-0 space-y-4"><div><h3 className="font-semibold">Bloom filter</h3><p className="text-sm text-soft">Has this page been seen?</p></div>
          <Slider label="Bits, as a power of two" value={m} min={10} max={16} onChange={setM} /><Slider label="Hashes for each item" value={hashes} min={1} max={8} onChange={setHashes} />
          <Bar label="Wrong yes, measured" value={wrong} max={1} text={pct(wrong)} tone="bg-warn" /><Bar label="Wrong yes, by formula" value={bloomTheory(truth.size, 2 ** m, hashes)} max={1} text={pct(bloomTheory(truth.size, 2 ** m, hashes))} tone="bg-soft" />
          <p className="text-sm" role="status">{size(2 ** m / 8)}, {pct(full)} of bits set. Pages wrongly reported as new: {[...truth.keys()].filter((x) => !filter.has(x)).length}. {hashes > 4 && full > 0.6 ? "More hashes now hurt, because they fill the bits." : "Measured on 4,000 pages that were never visited."}</p></section>
        <section className="well min-w-0 space-y-4"><div><h3 className="font-semibold">Count-Min Sketch</h3><p className="text-sm text-soft">How often was this page seen?</p></div>
          <Slider label="Counters in a row, as a power of two" value={w} min={4} max={11} onChange={setW} /><Slider label="Rows" value={depth} min={1} max={6} onChange={setDepth} />
          <div className="space-y-3">{picks.map(([x, n]) => <Bar key={x} label={x} value={sketch.estimate(x)} max={tall} text={`${show(sketch.estimate(x))}, really ${show(n)}`} />)}</div>
          <p className="text-sm" role="status">{size(2 ** w * depth * 4)}. Average overcount {over.toFixed(1)} for each page. It never undercounts, and popular pages suffer least in proportion.</p></section>
        <section className="well min-w-0 space-y-4"><div><h3 className="font-semibold">HyperLogLog</h3><p className="text-sm text-soft">How many different pages were seen?</p></div>
          <Slider label="Registers, as a power of two" value={p} min={4} max={12} onChange={setP} />
          <Bar label="Estimate" value={log.estimate} max={Math.max(log.estimate, truth.size)} text={show(log.estimate)} /><Bar label="Exact" value={truth.size} max={Math.max(log.estimate, truth.size)} text={show(truth.size)} tone="bg-soft" />
          <p className="text-sm" role="status">{size((2 ** p * 6) / 8)} at six bits a register. Off by {off >= 0 ? "+" : ""}{pct(off)}; the typical error at this size is about {pct(1.04 / 2 ** (p / 2))}.</p>
          <div aria-hidden className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-px">{[...log.reg.slice(0, 128)].map((r, i) => <span key={i} className="aspect-square rounded-[2px] bg-accent" style={{ opacity: 0.12 + r / 16 }} />)}</div><p className="text-xs text-soft">{p > 7 ? "The first 128 registers." : "The registers."} Stronger colour means a longer run of zeros was seen.</p></section>
      </div>
    </Frame>
  );
}
