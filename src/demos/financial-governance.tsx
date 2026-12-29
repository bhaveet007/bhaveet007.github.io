"use client";
import { useState } from "react";
import { Choice, Note, Slider } from "@/components/ui";
import { asOf, DAYS, OPENING, record } from "./shared-financial-governance";

const money = (v?: number) => (v ? `₹${v},000` : "nothing on record");
const VALUES = ["30", "50", "75"], days = Array.from({ length: DAYS }, (_, i) => i + 1);
const TINT: Record<number, string> = { 30: "bg-ai/25", 40: "bg-raised", 50: "bg-money/25", 60: "bg-data/25", 75: "bg-traffic/25" };

export default function Bitemporal() {
  const [facts, setFacts] = useState(OPENING), [about, setAbout] = useState(5), [known, setKnown] = useState(9), [value, setValue] = useState("75"), [from, setFrom] = useState(2), [to, setTo] = useState(6);
  const then = asOf(facts, about, known), now = asOf(facts, about, DAYS), today = facts[facts.length - 1].known + 1, end = Math.max(from, to);
  const add = () => { setFacts(record(facts, { value: +value, from, to: end + 1, known: today, why: "Correction added by you" })); setAbout(from); setKnown(today); };
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-xl font-semibold">What did we know, and when did we know it?</h2>
      <p className="mt-1 max-w-[44rem] text-soft">An account&apos;s credit limit changed on day 4, but the paperwork was only recorded on day 11. Each record keeps both dates, so old reports can be reproduced and new ones are right.</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <Slider label="Ask about day" value={about} min={1} max={DAYS} onChange={setAbout} /><Slider label="Using what was known on day" value={known} min={1} max={DAYS} onChange={setKnown} />
          <div className="mt-3"><Note tone={then?.value === now?.value ? "border-good" : "border-warn"}>On day {known}, the limit for day {about} was believed to be <strong>{money(then?.value)}</strong>. {then?.value === now?.value ? "The latest records agree." : <>The latest records say <strong>{money(now?.value)}</strong>, so a report rerun today would differ from the one sent on day {known}.</>}</Note></div>
          <h3 className="mt-6 font-medium">Record a backdated correction</h3>
          <div className="mt-2"><Choice label="Corrected limit" value={value} options={VALUES.map((id) => ({ id, label: money(+id) }))} onChange={setValue} /></div>
          <div className="mt-3 grid grid-cols-2 gap-4"><Slider label="True from day" value={from} min={1} max={DAYS} onChange={setFrom} /><Slider label="To day" value={end} min={1} max={DAYS} onChange={setTo} /></div>
          <div className="mt-2 flex flex-wrap gap-2"><button type="button" className="btn btn-main" disabled={today > DAYS} onClick={add}>{today > DAYS ? "No days left" : `Record it on day ${today}`}</button><button type="button" className="btn" onClick={() => { setFacts(OPENING); setAbout(5); setKnown(9); }}>Reset</button></div>
        </div>
        <div>
          <p className="text-sm text-soft">Limit in thousands of rupees. Across: the day asked about. Down: the day of asking.</p>
          <div className="mt-2 grid gap-px text-center text-[9px] tabular-nums sm:text-[11px]" style={{ gridTemplateColumns: `1.6rem repeat(${DAYS}, minmax(0, 1fr))` }} aria-hidden>
            <span />{days.map((d) => <span key={d} className={d === about ? "text-ink" : "text-soft"}>{d}</span>)}
            {days.map((k) => [<span key={k} className={`self-center ${k === known ? "text-ink" : "text-soft"}`}>{k}</span>, ...days.map((a) => { const f = asOf(facts, a, k)!; return <span key={`${k}-${a}`} onClick={() => { setAbout(a); setKnown(k); }} className={`cursor-pointer rounded-sm py-1 ${TINT[f.value]} ${a === about && k === known ? "outline-2 outline-accent2" : ""} ${k === known || a === about ? "text-ink" : "text-soft"}`}>{f.value}</span>; })])}
          </div>
          <p className="mt-2 text-sm text-soft">Read along a row to see one day&apos;s full report. A correction changes only the rows below it. Days still ahead show the limit then in force.</p>
        </div>
      </div>
      <h3 className="mt-6 font-medium">Stored records, never edited</h3>
      <ol className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{facts.map((f, i) => <li key={i} className={`well text-sm ${f === then ? "border-accent2" : ""}`}><span className="font-medium">{money(f.value)}</span>{f === then && <span className="text-accent2"> (answers this question)</span>}<span className="block text-soft">True from day {f.from}{f.to > DAYS ? " onward" : ` to day ${f.to - 1}`}, recorded on day {f.known}. {f.why}.</span></li>)}</ol>
      <p className="mt-3 text-sm text-soft">The account is invented. Every answer is looked up from the records above, in your browser.</p>
    </div>
  );
}
