"use client";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { create, POOL, SLO, tick, type Incident, type Sample } from "@/simulations/observability.ts";
import { Choice, Note, useClock } from "./ui";
type Key = Exclude<keyof Sample, "t">;
const METRICS: { key: Key; name: string; unit: string; max: number; limit?: number; digits?: number }[] = [
  { key: "rps", name: "Throughput", unit: " req/s", max: 1500 }, { key: "p95", name: "P95 latency", unit: " ms", max: 1000, limit: SLO.p95 }, { key: "errors", name: "Error rate", unit: "%", max: 16, limit: SLO.errors, digits: 1 },
  { key: "cpu", name: "CPU", unit: "%", max: 100 }, { key: "memory", name: "Memory", unit: "%", max: 100 }, { key: "lag", name: "Kafka consumer lag", unit: " events", max: 10000 }, { key: "connections", name: "Database connections", unit: ` of ${POOL}`, max: 110, limit: POOL },
];
const INCIDENTS: { id: Incident; label: string; note: string }[] = [
  { id: "none", label: "Healthy", note: "All signals are normal. Inject an incident and watch which charts move first." },
  { id: "latency", label: "Slow responses", note: "P95 climbs while errors stay flat, so requests succeed but slowly. A trace shows one slow span, portfolio.query, which points to the query rather than the network." },
  { id: "connections", label: "Connections exhausted", note: "Every database connection is taken. New requests wait, time out and turn into errors. Adding instances would make it worse, because each would want connections too." },
  { id: "backlog", label: "Consumer backlog", note: "Customers notice nothing yet, but lag is growing. That is why lag needs its own alert." },
  { id: "errors", label: "HTTP 500s", note: "Errors jump while latency barely moves, because failing is quick. Every failure logs the same panic, so the correlation ID leads straight to it." },
];
const fmt = (m: (typeof METRICS)[0], v: number) => `${v.toLocaleString("en", { maximumFractionDigits: m.digits ?? 0, minimumFractionDigits: m.digits ?? 0 })}${m.unit}`;
export default function Ops() {
  const [o, setO] = useState(create), [incident, setIncident] = useState<Incident>("none"), [on, setOn] = useState(true);
  const ref = useClock<HTMLDivElement>(on, 1000, () => setO((x) => tick(x, incident)));
  const now = o.samples[o.samples.length - 1];
  return (
    <div ref={ref}>
      <div className="flex flex-wrap justify-between gap-3"><Choice label="Inject an incident" value={incident} options={INCIDENTS} onChange={setIncident} /><button type="button" className="btn" onClick={() => setOn(!on)}>{on ? "Pause" : "Resume"}</button></div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[1.6fr_1fr]"><Note>{INCIDENTS.find((i) => i.id === incident)!.note}</Note>
        <p role="status" className={`rounded-lg border p-3 text-sm ${o.alert ? "border-bad text-bad" : "border-line text-soft"}`}>{o.alert ? "Alert firing: the service objective has been missed for 3 readings." : `No alert. Objective: P95 under ${SLO.p95} ms and errors under ${SLO.errors}%.`}</p></div>
      <p className="mt-5 text-sm text-soft">Simulated data, one reading a second. Dashed lines mark limits.</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {METRICS.map((m) => (<figure key={m.key} className="panel min-w-0 p-4"><figcaption className="label">{m.name}<span className="block text-xl font-semibold tabular-nums text-ink">{fmt(m, now[m.key])}</span></figcaption>
          <div className="mt-2 h-24" aria-hidden><ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 220, height: 96 }}><LineChart data={o.samples} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} accessibilityLayer={false}><CartesianGrid vertical={false} stroke="var(--color-line)" /><XAxis dataKey="t" hide /><YAxis domain={[0, m.max]} hide />
            {m.limit && <ReferenceLine y={m.limit} stroke="var(--color-soft)" strokeDasharray="4 4" />}
            <Tooltip cursor={{ stroke: "var(--color-soft)" }} isAnimationActive={false} content={({ active, payload }) => active && payload?.length ? <div className="rounded border border-line bg-raised px-2 py-1 text-[13px]">{fmt(m, payload[0].value as number)}<span className="block text-soft">{now.t - (payload[0].payload as Sample).t} s ago</span></div> : null} />
            <Line dataKey={m.key} stroke="var(--color-accent)" strokeWidth={2} dot={false} isAnimationActive={false} type="monotone" /></LineChart></ResponsiveContainer></div></figure>))}
        <div className="panel min-w-0 overflow-hidden p-4"><h3 className="label">Logs</h3><ul className="mt-2 space-y-1.5 font-mono text-[12px] leading-snug">{o.logs.slice(0, 4).map((l) => <li key={l.id} className="break-words"><span className={{ info: "text-soft", warn: "text-warn", error: "text-bad" }[l.level]}>{l.level}</span> {l.text} <span className="text-soft">trace={l.id}</span></li>)}</ul></div>
      </div>
      <details className="mt-4"><summary className="py-2 text-sm text-soft hover:text-ink">Show recent readings as a table</summary><div className="overflow-x-auto"><table className="w-full min-w-[44rem] text-left text-sm tabular-nums"><thead><tr>{["Seconds ago", ...METRICS.map((m) => m.name)].map((h) => <th key={h} className="border-b border-line py-2 pr-3 font-medium">{h}</th>)}</tr></thead><tbody>{o.samples.slice(-6).reverse().map((s) => <tr key={s.t}><td className="py-1.5">{now.t - s.t}</td>{METRICS.map((m) => <td key={m.key}>{fmt(m, s[m.key])}</td>)}</tr>)}</tbody></table></div></details>
    </div>
  );
}
