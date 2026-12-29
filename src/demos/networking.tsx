"use client";
import { useState } from "react";
import { Choice, Note, Slider } from "@/components/ui";
import { FILES, transfer, type Protocol } from "./shared-networking.ts";
const NAMES: Record<Protocol, string> = { h1: "HTTP/1.1", h2: "HTTP/2", h3: "HTTP/3" }, IDS = Object.keys(NAMES) as Protocol[];
const SAYS: Record<Protocol, string> = {
  h1: "One connection carries one response at a time, so each file waits for the one before it plus a round trip. Browsers open several connections to soften this.",
  h2: "Files share one TCP connection and take turns. TCP delivers in order, so after a loss, packets of other files arrive but have to wait.",
  h3: "Each file is its own QUIC stream. A lost packet holds back only later packets of the same file.",
};
export default function HeadOfLine() {
  const [p, setP] = useState<Protocol>("h2"), [lost, setLost] = useState([4]), [rtt, setRtt] = useState(10);
  const all = Object.fromEntries(IDS.map((id) => [id, transfer(id, lost, rtt)])) as Record<Protocol, ReturnType<typeof transfer>>, t = all[p], end = Math.max(...t.finish) + 1;
  const toggle = (i: number) => setLost(lost.includes(i) ? lost.filter((x) => x !== i) : [...lost, i]);
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Lose a packet and see who waits</h2>
      <p className="mt-1 text-sm text-soft">Four files are sent over one connection. Press packets in the sending order to lose or restore them.</p>
      <div className="mt-5 grid items-end gap-4 sm:grid-cols-2"><Choice label="Protocol" value={p} options={IDS.map((id) => ({ id, label: NAMES[id] }))} onChange={setP} /><Slider label="Round trip, in packet times" value={rtt} min={2} max={20} step={2} onChange={setRtt} /></div>
      <p className="label mt-5">Sending order</p>
      <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-8">{t.packets.map((k, i) => <button key={i} type="button" aria-pressed={k.lost} aria-label={`Packet ${i + 1}, ${FILES[k.file].name} part ${k.part + 1}, ${k.lost ? "lost" : "delivered"}`} onClick={() => toggle(i)} className={`min-h-11 rounded border px-1 text-[12px] leading-tight ${k.lost ? "border-bad bg-bad/15" : "border-line bg-raised"}`}>{FILES[k.file].name} {k.part + 1}<span className="block text-soft">{k.lost ? "lost" : "sent"}</span></button>)}</div>
      <p className="label mt-5">When the browser can use each packet</p>
      <div className="mt-2 space-y-2">{FILES.map((f, file) => <div key={f.name} className="grid grid-cols-[3.5rem_1fr] items-center gap-2 text-sm"><span>{f.name}</span><svg viewBox="0 0 100 9" preserveAspectRatio="none" role="img" aria-label={`${f.name} is complete at ${t.finish[file]}`} className="h-9 w-full rounded border border-line bg-bg">
        {t.packets.filter((k) => k.file === file).map((k) => { const x = (n: number) => (n / end) * 100; return <g key={k.part}>{k.held && <rect x={x(k.arrives)} y="4" width={x(k.usable - k.arrives)} height="1" fill="var(--color-warn)" />}<rect x={x(k.arrives)} y="1.5" width={Math.max(0.8, x(0.7))} height="6" fill={k.lost ? "var(--color-bad)" : k.held ? "var(--color-warn)" : "var(--color-good)"} /></g>; })}
        <line x1={(t.finish[file] / end) * 100} x2={(t.finish[file] / end) * 100} y1="0" y2="9" stroke="var(--color-ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg></div>)}</div>
      <p className="mt-2 text-sm text-soft">Green: arrived and usable. Red: resent after a loss. Amber: arrived but held back, with a line for the wait. Vertical line: file complete.</p>
      <table className="mt-5 w-full text-left text-sm"><caption className="pb-2 text-left text-soft">Completion time in packet times</caption><thead><tr className="text-soft"><th className="font-normal">Protocol</th>{FILES.map((f) => <th key={f.name} className="py-1 font-normal">{f.name}</th>)}<th className="font-normal">held</th></tr></thead><tbody>{IDS.map((id) => <tr key={id} className="border-t border-line tabular-nums"><th className={`py-2 font-normal ${id === p ? "text-accent" : ""}`}>{NAMES[id]}</th>{all[id].finish.map((n, i) => <td key={i}>{n}</td>)}<td className={all[id].held ? "text-warn" : ""}>{all[id].held}</td></tr>)}</tbody></table>
      <div className="mt-5"><Note>{SAYS[p]}</Note></div>
      <p className="mt-3 text-sm text-soft">A simplified model: no congestion control, and a lost packet is resent one round trip later.</p>
    </div>
  );
}
