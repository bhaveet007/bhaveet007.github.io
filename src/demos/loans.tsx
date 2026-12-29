"use client";
import { useState } from "react";
import { Choice, Note, Slider, Stat } from "@/components/ui";
import { emi, flat, schedule, totalInterest, type Prepay } from "./shared-loans";

const inr = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rs = (paise: number) => `₹${inr.format(paise / 100)}`, months = (n: number) => `${n} ${n === 1 ? "month" : "months"}`;

export default function Amortisation() {
  const [lakh, setLakh] = useState(5), [rate, setRate] = useState(12), [term, setTerm] = useState(60), [extra, setExtra] = useState(100), [when, setWhen] = useState(12), [mode, setMode] = useState<Prepay["mode"]>("shorter"), [look, setLook] = useState(24);
  const principal = lakh * 1e7, bps = Math.round(rate * 100), month = Math.min(when, term - 1), pay = emi(principal, bps, term), at = Math.min(look, term);
  const base = schedule(principal, bps, term), rows = schedule(principal, bps, term, extra ? { month, amount: extra * 1e5, mode } : undefined), f = flat(principal, bps, term);
  const last = rows[rows.length - 1], saved = totalInterest(base) - totalInterest(rows), next = rows[month]?.payment ?? 0;
  const line = (r: typeof rows) => [`M0,0`, ...r.map((x) => `L${x.month},${(100 - (x.closing / principal) * 100).toFixed(2)}`)].join("");
  const left = (r: typeof rows) => r[at - 1]?.closing ?? 0;
  const lines = [{ name: "Original plan", r: base, c: "var(--color-soft)", dash: "5 4" }, { name: "With prepayment", r: rows, c: "var(--color-money)", dash: undefined }];
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-xl font-semibold">A loan schedule, exact to the paisa</h2>
      <div className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-3">
        <Slider label="Loan (₹ lakh)" value={lakh} min={1} max={50} onChange={setLakh} /><Slider label="Yearly rate" value={rate} min={6} max={24} step={0.25} unit="%" onChange={setRate} /><Slider label="Term" value={term} min={6} max={120} unit=" months" onChange={setTerm} />
        <Slider label="Prepay (₹ thousand)" value={extra} min={0} max={500} step={10} onChange={setExtra} /><Slider label="Prepay after instalment" value={month} min={1} max={term - 1} onChange={setWhen} />
        <div><span className="mb-1 block text-sm text-soft">Use the prepayment to</span><Choice label="Use the prepayment to" value={mode} options={[{ id: "shorter", label: "End sooner" }, { id: "lower", label: "Lower the EMI" }]} onChange={setMode} /></div>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 lg:grid-cols-4"><Stat label="EMI" value={rs(pay)} /><Stat label="Total interest" value={rs(totalInterest(rows))} /><Stat label="Last instalment" value={rs(last.payment)} /><Stat label="Balance at the end" value={rs(last.closing)} tone="text-good" /></dl>
      <div className="mt-5"><Note tone="border-good">{!extra ? `No prepayment. The EMI is rounded up to a rupee, so the last instalment is ${rs(Math.abs(pay - last.payment))} ${last.payment <= pay ? "smaller" : "larger"} and the balance closes at zero.` : `Prepaying ${rs(rows[month - 1]?.prepaid ?? 0)} saves ${rs(saved)} of interest. ${mode === "shorter" ? `The loan ends ${months(term - rows.length)} early.` : next ? `Instalments after it are ${rs(next)}.` : "It closes the loan."} The last instalment absorbs all rounding.`}</Note></div>
      <h3 className="mt-6 font-medium">Balance after each instalment, from {rs(principal)} to zero</h3>
      <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm">{lines.map((l) => <span key={l.name} className="flex items-center gap-2"><svg width="20" height="4" aria-hidden><line x2="20" y1="2" y2="2" stroke={l.c} strokeWidth="2" strokeDasharray={l.dash} /></svg>{l.name}: <span className="tabular-nums">{rs(left(l.r))}</span></span>)}</div>
      <svg viewBox={`0 0 ${term} 100`} preserveAspectRatio="none" className="mt-3 h-40 w-full border-b border-l border-line" role="img" aria-label={`Balance falls from ${rs(principal)} to zero over ${rows.length} instalments`} onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setLook(Math.min(term, Math.max(1, Math.round(((e.clientX - b.left) / b.width) * term)))); }}>
        <rect width={term} height="100" fill="transparent" />
        {lines.map((l) => <path key={l.name} d={line(l.r)} fill="none" stroke={l.c} strokeWidth="2" strokeDasharray={l.dash} vectorEffect="non-scaling-stroke" />)}
        <line x1={at} x2={at} y1="0" y2="100" stroke="var(--color-ink)" opacity="0.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <Slider label="Look at instalment" value={at} min={1} max={term} onChange={setLook} />
      <div className="well mt-5"><h3 className="font-medium">The same {rate}% quoted as a flat rate</h3><p className="mt-1 text-soft">Interest is charged on the full loan for the whole term: {rs(f.charged)} instead of {rs(totalInterest(base))}. The instalment would be {rs(f.payment)}, the same as a reducing rate of about <span className="text-warn">{f.equivalent.toFixed(1)}%</span>.</p></div>
      <details className="mt-4"><summary className="min-h-11 py-2 font-medium">Full schedule, {months(rows.length)}</summary>
        <div className="well max-h-80 overflow-auto" tabIndex={0} role="region" aria-label="Repayment schedule"><table className="w-full whitespace-nowrap text-right text-[13px] tabular-nums"><thead className="text-soft"><tr>{["No.", "Payment", "Interest", "Principal", "Prepaid", "Balance"].map((h) => <th key={h} className="px-2 py-1 font-normal">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.month} className="border-t border-line"><td className="px-2 py-1">{r.month}</td>{[r.payment, r.interest, r.principal, r.prepaid, r.closing].map((v, i) => <td key={i} className="px-2 py-1">{rs(v)}</td>)}</tr>)}</tbody></table></div></details>
      <p className="mt-3 text-sm text-soft">Calculated in your browser with whole paise, with the EMI rounded up to a rupee. Interest is one twelfth of the yearly rate each month. An illustration, not an offer or advice.</p>
    </div>
  );
}
