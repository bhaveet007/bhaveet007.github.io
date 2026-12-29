"use client";
import { useMemo, useState } from "react";
import { Choice, Note, Slider, Stat } from "@/components/ui";
import { estimate, short, simulate, type Plan } from "./shared-design-method.ts";
type Id = "chat" | "photos" | "tickets";
const PLANS: Record<Id, Plan & { name: string }> = {
  chat: { name: "Chat app", users: 10, actions: 40, peak: 3, kilobytes: 1, writes: 30, days: 365, latency: 80, slots: 50, busy: 60 },
  photos: { name: "Photo sharing", users: 5, actions: 30, peak: 3, kilobytes: 300, writes: 5, days: 730, latency: 200, slots: 50, busy: 60 },
  tickets: { name: "Ticket sale", users: 2, actions: 10, peak: 20, kilobytes: 2, writes: 10, days: 90, latency: 300, slots: 50, busy: 60 },
};
export default function Capacity() {
  const [id, setId] = useState<Id>("tickets"), [p, setP] = useState<Plan>(PLANS.tickets), e = estimate(p), put = (k: keyof Plan) => (n: number) => setP({ ...p, [k]: n });
  const rate = e.peak / e.servers, seconds = p.latency / 1000, one = useMemo(() => simulate(rate, seconds, p.slots), [rate, seconds, p.slots]);
  const lines: [string, string, string][] = [
    ["Average rate", `${p.users} M users × ${p.actions} requests a day ÷ 86,400 s`, `${short(e.average)} requests/s`],
    ["Peak rate", `${short(e.average)} requests/s × ${p.peak}`, `${short(e.peak)} requests/s`],
    ["In progress (Little's law)", `${short(e.peak)} requests/s × ${seconds} s`, `${short(e.inFlight)} requests`],
    ["Servers", `${short(e.inFlight)} requests ÷ (${p.slots} per server × ${p.busy}% busy)`, `${e.servers.toLocaleString("en-GB")} servers`],
    ["New data", `${short(e.daily)} requests a day × ${p.writes}% writes × ${p.kilobytes} kB`, `${short(e.bytesPerDay, "B")} a day`],
    ["Storage", `${short(e.bytesPerDay, "B")} a day × ${p.days} days × 3 copies`, short(e.stored, "B")],
    ["Outgoing bandwidth", `${short(e.peak)} requests/s × ${100 - p.writes}% reads × ${p.kilobytes} kB × 8 bits`, short(e.bitsOut, "bit/s")],
  ];
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Estimate a system before drawing it</h2>
      <p className="mt-1 text-sm text-soft">Start from an example, move the sliders, and follow the units from line to line.</p>
      <div className="mt-5"><Choice label="Example" value={id} options={(Object.keys(PLANS) as Id[]).map((x) => ({ id: x, label: PLANS[x].name }))} onChange={(x) => { setId(x); setP(PLANS[x]); }} /></div>
      <div className="mt-5 grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
        <Slider label="Daily users" value={p.users} min={1} max={100} unit=" M" onChange={put("users")} /><Slider label="Requests per user a day" value={p.actions} min={1} max={100} onChange={put("actions")} /><Slider label="Peak compared with average" value={p.peak} min={1} max={30} unit="×" onChange={put("peak")} />
        <Slider label="Time per request" value={p.latency} min={10} max={2000} step={10} unit=" ms" onChange={put("latency")} /><Slider label="Requests one server holds at once" value={p.slots} min={5} max={200} step={5} onChange={put("slots")} /><Slider label="How busy to run servers at peak" value={p.busy} min={30} max={100} step={5} unit="%" onChange={put("busy")} />
        <Slider label="Size of each item" value={p.kilobytes} min={1} max={1000} unit=" kB" onChange={put("kilobytes")} /><Slider label="Share that are writes" value={p.writes} min={1} max={100} unit="%" onChange={put("writes")} /><Slider label="Keep data for" value={p.days} min={7} max={3650} unit=" days" onChange={put("days")} />
      </div>
      <dl className="mt-5 divide-y divide-line border-y border-line">{lines.map(([what, how, out]) => <div key={what} className="grid gap-x-4 py-2 sm:grid-cols-[12rem_1fr_auto]"><dt className="font-medium">{what}</dt><dd className="text-sm text-soft tabular-nums sm:self-center">{how}</dd><dd className="font-semibold tabular-nums">{out}</dd></div>)}</dl>
      <h3 className="mt-6 font-medium">Check the servers with random arrivals</h3><p className="text-sm text-soft">6,000 requests are sent to one server at {short(rate)} a second, with random gaps and random durations. This runs in the page and does not use the formula.</p>
      <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Formula says" value={(rate * seconds).toFixed(1)} /><Stat label="Measured average" value={one.average.toFixed(1)} /><Stat label="Highest moment" value={one.most} tone={one.most > p.slots ? "text-warn" : ""} /><Stat label={`Time above ${p.slots}`} value={`${one.over.toFixed(1)}%`} tone={one.over > 1 ? "text-bad" : "text-good"} /></dl>
      <div className="mt-5"><Note tone={one.over > 1 ? "border-bad" : "border-good"}>{one.over > 1 ? "The average fits, but random bursts go past what one server can hold. Lower how busy the servers run, or accept some queueing." : "There is enough headroom for random bursts. The estimate still leaves out a lost zone and slower replies under load."}</Note></div>
    </div>
  );
}
