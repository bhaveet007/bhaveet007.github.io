"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Link2, Link2Off, RotateCcw } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Choice, Motion, Note, Slider, useClock, useStill } from "@/components/ui";
import { CHART, funded } from "./chart.ts";
import { account, advance, audit, balance, balancesOf, capture, crash, enqueue, exchange, flush, hold, NORMAL, postLines, rebuild, reverse, tamper, transfer, trialBalance, voidHold, type Entry, type Ledger, type Line, type Result, type Tampering, type Transfer } from "./engine.ts";
import { convert, format, parse, type Rate } from "./money.ts";
import { race, type Move, type Race } from "./race.ts";

const PRICE = "83.27", TABS = ["Transfer", "Concurrent", "Hold", "Currency", "Batch", "Crash", "Tamper"] as const;
type Tab = (typeof TABS)[number];
const rate = (at: number): Rate => ({ from: "INR", to: "USD", price: PRICE, source: "demo rate", at });
const WALLETS = ["asha", "ravi", "zoya", "shop"], nameOf = (id: string) => CHART.find((a) => a.id === id)!.name;
const KINDS: Record<Entry["kind"], string> = { transfer: "Transfer", batch: "Batch", fx: "Currency exchange", hold: "Hold", capture: "Capture", void: "Void", expire: "Expired hold", reversal: "Reversal" };
const linesOf = (e: Entry) => (e.post.length ? e.post : e.hold.length ? e.hold : e.release);

function start(): Ledger {
  const sale: Line[] = [{ account: "asha", side: "debit", amount: 84_900 }, { account: "shop", side: "credit", amount: 83_200 }, { account: "fees", side: "credit", amount: 1_700 }];
  const steps: ((s: Ledger) => Result)[] = [
    (s) => postLines(s, { key: "sale-1", lines: sale, note: "Book order, less a fee" }),
    (s) => transfer(s, { key: "rent", debit: "ravi", credit: "asha", amount: 120_000, note: "Shared rent" }),
    (s) => exchange(s, { key: "gift", debit: "asha", credit: "meera", amount: 100_000, note: "Gift sent abroad" }, rate(0)),
    (s) => hold(s, { key: "preorder", debit: "zoya", credit: "shop", amount: 60_000, note: "Pre-order" }, 120),
  ];
  return steps.reduce((s, f) => f(s).state, funded());
}

const MOVES: Record<Move, [letter: string, look: string, meaning: string]> = {
  read: ["R", "border-line text-soft", "read the balances"],
  conflict: ["X", "border-warn text-warn", "a balance changed since, so read again"],
  commit: ["W", "border-good bg-good/15 text-good", "written"],
  "lost reply": ["L", "border-bad text-bad", "written, but the reply was lost"],
  repeat: ["S", "border-accent text-accent", "sent again, recognised, nothing written"],
  refused: ["N", "border-bad bg-bad/15 text-bad", "refused"],
};
function RaceView({ r, before }: { r: Race; before: Ledger }) {
  const workers = [...new Set(r.steps.map((s) => s.worker))].sort((a, b) => a - b), posted = (s: Ledger, id: string) => balancesOf(account(s, id)!, balance(s, id)).posted;
  return (
    <div className="mt-4">
      <p className="text-sm text-soft">Each row is one worker. Time runs left to right.</p>
      <div className="mt-2 overflow-x-auto pb-2" tabIndex={0} role="group" aria-label="Order of steps, scrollable">
        <div className="min-w-[480px] space-y-1">{workers.map((w) => (
          <div key={w} className="grid items-center gap-px" style={{ gridTemplateColumns: `5.5rem repeat(${r.steps.length}, minmax(0, 1fr))` }} role="img" aria-label={`Worker ${w + 1}: ${r.steps.filter((s) => s.worker === w).map((s) => s.move).join(", ")}`}>
            <span className="text-[13px]">Worker {w + 1}</span>
            {r.steps.map((s, i) => (s.worker === w ? <span key={i} className={`grid h-6 min-w-3 place-items-center rounded-sm border font-mono text-[11px] font-bold leading-none ${MOVES[s.move][1]}`}>{MOVES[s.move][0]}</span> : <span key={i} className="h-px bg-line" />))}
          </div>))}</div>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-soft">{Object.values(MOVES).filter(([l]) => r.steps.some((s) => MOVES[s.move][0] === l)).map(([l, look, m]) => <li key={l} className="flex items-center gap-1.5"><span className={`grid size-5 place-items-center rounded-sm border font-mono text-[11px] font-bold ${look}`}>{l}</span>{m}</li>)}</ul>
      <table className="mt-4 w-full text-left text-[13px] tabular-nums sm:text-sm [&_td+td]:whitespace-nowrap [&_td+td]:pl-2 [&_th+th]:pl-2"><caption className="pb-2 text-left font-medium">Same workers, same order, two ways of storing balances</caption>
        <thead className="text-soft"><tr><th className="font-normal">Account</th><th className="text-right font-normal">Ledger</th><th className="text-right font-normal">Plain table</th><th className="text-right font-normal">Wrong by</th></tr></thead>
        <tbody>{Object.entries(r.naive.balances).map(([id, plain]) => { const real = posted(r.state, id); return <tr key={id} className="border-t border-line"><td className="py-1.5">{nameOf(id)}</td><td className="text-right">{format(real, "INR")}</td><td className="text-right">{format(plain, "INR")}</td><td className={`text-right ${plain === real ? "text-soft" : "font-semibold text-bad"}`}>{plain === real ? "nothing" : format(plain - real, "INR")}</td></tr>; })}</tbody></table>
      <p className="mt-2 text-sm text-soft">{r.naive.after === r.naive.before ? "The plain table kept its total this time." : `The plain table ${r.naive.after > r.naive.before ? "created" : "destroyed"} ${format(Math.abs(r.naive.after - r.naive.before), "INR")}.`} The ledger wrote {r.state.journal.length - before.journal.length} entries for {workers.length} requests.</p>
    </div>
  );
}

const jobsFor = (n: number, workers: number) => Array.from({ length: workers }, (_, i): Transfer => ({ key: `race-${n}-${i}`, debit: ["asha", "ravi", "zoya"][i % 3], credit: "shop", amount: 1000 * (i + 1), note: `Worker ${i + 1} pays the shop` }));
const firstRun = () => { const before = start(); return { r: race(before, jobsFor(0, 6), 0), before }; };

export default function LedgerDemo() {
  const [opening] = useState(firstRun), [s, setS] = useState(opening.r.state), [picked, setPicked] = useState(7), [tab, setTab] = useState<Tab>("Concurrent");
  const [say, setSay] = useState<{ text: string; tone: "good" | "warn" | "bad" | "accent" }>({ text: "Six workers have just paid the bookshop at the same moment. The ledger is exact. The plain table is not.", tone: "accent" });
  const [from, setFrom] = useState("asha"), [to, setTo] = useState("ravi"), [text, setText] = useState("250.00"), [n, setN] = useState(1), [last, setLast] = useState<Transfer | null>(null);
  const [workers, setWorkers] = useState(6), [seed, setSeed] = useState(22), [ran, setRan] = useState<{ r: Race; before: Ledger } | null>(opening);
  const [replica, setReplica] = useState<Ledger | null>(null), [replayed, setReplayed] = useState<number | null>(null), [down, setDown] = useState(false);
  const still = useStill(), total = s.journal.length;
  const ref = useClock<HTMLDivElement>(replayed !== null, 160, () => {
    const next = still ? total : (replayed ?? 0) + 1;
    setS(rebuild(s, next)); setPicked(next);
    if (next >= total) { setReplayed(null); setDown(false); setSay({ text: `Rebuilt every balance, hold and request key from ${total} entries. Nothing was lost.`, tone: "good" }); } else setReplayed(next);
  });
  const check = useMemo(() => (down ? null : audit(s)), [s, down]), trial = trialBalance(s), stopped = down || replica !== null;
  const amount = parse(text, "INR"), entry = s.journal[picked - 1], damage = check?.chain ?? null;
  const heldBy = entry?.kind === "hold" ? s.holds.get(entry.seq) : undefined, openHolds = [...s.holds.values()].filter((h) => h.status === "open").length;

  const act = (r: Result, text: string) => {
    setN(n + 1);
    if (!r.ok) { setSay({ text: `Refused. ${r.why}`, tone: "bad" }); return; }
    setS(r.state); setPicked(r.entry.seq);
    setSay(r.replayed ? { text: `This request was already done. The ledger returned entry ${r.entry.seq} and wrote nothing.`, tone: "accent" } : { text, tone: "good" });
  };
  const send = () => { const t = { key: `pay-${n}`, debit: from, credit: to, amount: amount!, note: "Wallet transfer" }; setLast(t); act(transfer(s, t), `Posted entry ${total + 1}: ${format(amount!, "INR")} from ${nameOf(from)} to ${nameOf(to)}, in one step.`); };
  const runRace = () => {
    const r = race(s, jobsFor(n, workers), seed);
    setRan({ r, before: s }); setS(r.state); setPicked(r.state.journal.length); setSeed(seed + 1); setN(n + 1);
    const count = (m: Move) => r.steps.filter((x) => x.move === m).length;
    setSay({ text: `${workers} workers hit the same account. ${count("conflict")} had to read again and ${count("lost reply")} lost their reply and sent again. Each payment was still posted once.`, tone: "good" });
  };
  const damageIt = (how: Tampering) => { setReplica(s); setS(tamper(s, picked, how)); setSay({ text: { edit: `Someone multiplied both sides of entry ${picked} by ten. The trial balance still matches. The hash does not.`, rehash: `Entry ${picked} was changed and given a new, correct hash. Its neighbour or the outside copy still remembers the old one.`, rewrite: `Entry ${picked} was changed and every later hash was recalculated. Only the hashes kept outside the journal can show it.` }[how], tone: "bad" }); };
  const move = (seconds: number) => { const next = advance(s, seconds), gone = next.journal.length - total; setS(next); setSay({ text: gone ? `${gone} hold${gone > 1 ? "s" : ""} passed the deadline. The money is available again.` : `The clock moved ${seconds} seconds. No hold has expired yet.`, tone: gone ? "warn" : "accent" }); };

  const pickWallet = (label: string, value: string, set: (v: string) => void) => <label className="text-sm"><span className="block text-soft">{label}</span><select className="btn mt-1 w-full" value={value} onChange={(e) => set(e.target.value)}>{WALLETS.map((w) => <option key={w} value={w}>{nameOf(w)}</option>)}</select></label>;
  const amountBox = <label className="text-sm"><span className="block text-soft">Rupees</span><input className="well mt-1 min-h-11 w-full py-2 tabular-nums" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} aria-invalid={amount === null} /></label>;
  const fields = <div className="grid gap-3 sm:grid-cols-3">{pickWallet("From", from, setFrom)}{pickWallet("To", to, setTo)}{amountBox}</div>;
  const ready = !stopped && !!amount && from !== to;
  const quote = amount ? convert(amount, rate(s.now)) : null;
  const panels: Record<Tab, ReactNode> = {
    Transfer: <>{fields}<div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn btn-main" disabled={!ready} onClick={send}>Post transfer</button>
      <button type="button" className="btn" disabled={stopped || !last} onClick={() => act(transfer(s, last!), "")}>Send the last request again</button>
      <button type="button" className="btn" disabled={stopped || !last} onClick={() => act(transfer(s, { ...last!, amount: last!.amount + 100 }), "")}>Reuse its key for another amount</button></div></>,
    Concurrent: <><div className="flex flex-wrap items-end gap-4"><div className="w-56 max-w-full"><Slider label="Workers" value={workers} min={2} max={9} onChange={setWorkers} /></div><button type="button" className="btn btn-main" disabled={stopped} onClick={runRace}>Run them at once</button></div>{ran ? <RaceView {...ran} /> : <p className="mt-3 max-w-[44rem] text-sm text-soft">Workers pay the bookshop at the same moment. Their reads and writes are shuffled, and some replies get lost. A plain table of balances runs beside the ledger with the same shuffle.</p>}</>,
    Hold: <>{fields}<div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn btn-main" disabled={!ready} onClick={() => act(hold(s, { key: `hold-${n}`, debit: from, credit: to, amount: amount!, note: "Reserved" }, 60), `${format(amount!, "INR")} is reserved for 60 seconds. ${nameOf(from)}'s posted balance is unchanged, but less is available.`)}>Place a hold</button>
      <button type="button" className="btn" disabled={stopped} onClick={() => move(30)}>Move the clock 30 s</button></div><p className="mt-3 text-sm text-soft">{openHolds} open. Select a hold in the journal to capture or void it.</p></>,
    Currency: <><div className="grid gap-3 sm:grid-cols-2">{pickWallet("From", from, setFrom)}{amountBox}</div>{quote && <p className="mt-3 text-sm">At {PRICE} rupees to the dollar, Meera gets {format(quote.received, "USD")}, which costs {format(quote.cost, "INR")}. The {format(quote.residue, "INR")} that does not make a whole cent goes to a rounding account.</p>}
      <button type="button" className="btn btn-main mt-3" disabled={stopped || !quote?.received} onClick={() => act(exchange(s, { key: `fx-${n}`, debit: from, credit: "meera", amount: amount!, note: `${nameOf(from)} pays Meera` }, rate(s.now)), `Rupees and dollars each balance by themselves. The leftover ${format(quote!.residue, "INR")} has its own line.`)}>Exchange and send</button></>,
    Batch: <><div className="flex flex-wrap gap-2"><button type="button" className="btn" disabled={stopped || s.queue.length >= 60} onClick={() => { let next = s; for (let i = 0; i < 10; i++) next = enqueue(next, { key: `tap-${n}-${i}`, debit: ["asha", "ravi", "zoya"][i % 3], credit: "shop", amount: 100 + 50 * i, note: "Small sale" }); setS(next); setN(n + 1); setSay({ text: `${next.queue.length} sales are waiting. Posting them one by one would write the shop's account ${next.queue.length} times.`, tone: "accent" }); }}>Queue 10 small sales</button>
      <button type="button" className="btn btn-main" disabled={stopped || !s.queue.length} onClick={() => { const f = flush(s); setS(f.state); if (f.entry) setPicked(f.entry.seq); setSay({ text: `${f.accepted} sales posted as one entry, so the shop's account was written once instead of ${f.accepted} times.${f.refused.length ? ` ${f.refused.length} were refused.` : ""}`, tone: "good" }); }}>Post the queue</button></div>
      <div className="mt-3 flex min-h-6 flex-wrap gap-1" role="img" aria-label={`${s.queue.length} sales queued`}>{s.queue.map((q) => <span key={q.key} className="size-4 rounded-sm bg-accent" />)}</div><p className="mt-2 text-sm text-soft">{s.queue.length} waiting. They are only in memory until they are posted, so a caller gets its answer after that.</p></>,
    Crash: <><p className="max-w-[44rem] text-sm text-soft">Balances, holds and request keys live in memory. Only the journal is on disk.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn btn-main" disabled={stopped} onClick={() => { setS(crash(s)); setDown(true); setSay({ text: `Memory is gone${s.queue.length ? `, with ${s.queue.length} queued sales nobody had been promised` : ""}. The ${total} journal entries survived.`, tone: "bad" }); }}>Crash</button>
      <button type="button" className="btn" disabled={!down || replayed !== null} onClick={() => { setReplayed(0); setSay({ text: "Replaying the journal from the first entry.", tone: "accent" }); }}>Rebuild from the journal</button></div></>,
    Tamper: <><p className="max-w-[44rem] text-sm text-soft">Select an entry in the journal, then damage it on disk. Entry {picked} is selected.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn" disabled={stopped} onClick={() => damageIt("edit")}>Change the amount</button><button type="button" className="btn" disabled={stopped} onClick={() => damageIt("rehash")}>Also fix its hash</button><button type="button" className="btn" disabled={stopped} onClick={() => damageIt("rewrite")}>Rewrite every later hash</button>
      <button type="button" className="btn btn-main" disabled={!replica} onClick={() => { setS(replica!); setReplica(null); setSay({ text: "The journal was restored from its replica. All three checks pass.", tone: "good" }); }}>Restore from the replica</button></div></>,
  };
  const bad = (seq: number) => !!damage && seq >= damage.from && seq <= damage.to;

  return (
    <Motion>
      <div ref={ref} className="panel min-w-0 p-3 sm:p-6">
        <section aria-label="Trial balance" className="sticky top-17 z-10 -mx-3 border-b border-line bg-panel px-3 py-3 sm:-mx-6 sm:px-6">
          <div className="grid grid-cols-2 gap-x-4 sm:gap-x-8">{trial.map((t) => { const most = Math.max(t.debit, t.credit, 1); return (
            <div key={t.currency}><div className="flex justify-between gap-2 text-[13px]"><span className="font-semibold">{t.currency}<span className="max-sm:sr-only"> trial balance</span></span><span className={down ? "text-warn" : t.balanced ? "text-good" : "text-bad"}>{down && replayed === null ? "Not in memory" : t.balanced ? "Balanced" : "Does not balance"}</span></div>
              {(["debit", "credit"] as const).map((k) => <div key={k} className="mt-1 grid items-center gap-x-2 text-[13px] tabular-nums max-sm:grid-cols-[auto_1fr] sm:grid-cols-[3.2rem_1fr_6.8rem]"><span className="text-soft">{k === "debit" ? "Debits" : "Credits"}</span><span className="h-1 bg-raised max-sm:order-last max-sm:col-span-2 sm:h-2"><span className={`block h-full ${k === "debit" ? "bg-accent" : "bg-accent2"}`} style={{ width: `${(t[k] / most) * 100}%` }} /></span><span className="text-right">{format(t[k], t.currency)}</span></div>)}</div>); })}</div>
          <p className={`mt-2 text-[13px] ${down ? "text-warn" : damage || check?.drift.length ? "text-bad" : "text-good"}`}>{down ? "Waiting for a rebuild" : damage ? `Damage found ${damage.from === damage.to ? `at entry ${damage.from}` : `between entries ${damage.from} and ${damage.to}`}. ${damage.why}` : check?.drift.length ? "Stored balances disagree with the journal" : `Hash chain intact across ${total} entries`}{!down && damage && check?.drift.length ? ` Stored balances also disagree for ${[...new Set(check.drift.map(nameOf))].join(", ")}.` : ""}</p>
        </section>
        <div className="mt-5"><Choice label="What to do" value={tab} options={TABS.map((t) => ({ id: t, label: t }))} onChange={setTab} /></div>
        <div className="well mt-3 min-h-40 p-4">{panels[tab]}</div>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1 basis-72"><Note tone={{ good: "border-good", warn: "border-warn", bad: "border-bad", accent: "border-accent" }[say.tone]}>{say.text}</Note></div>
          <button type="button" className="btn" onClick={() => { setS(opening.r.state); setPicked(7); setRan(opening); setReplica(null); setDown(false); setReplayed(null); setLast(null); setSay({ text: "Back to where the demo began.", tone: "accent" }); }}><RotateCcw size={16} aria-hidden />Reset</button></div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <section aria-label="Accounts"><h3 className="font-semibold">Accounts</h3>
            <ul className="mt-3 space-y-1.5">{CHART.map((a) => {
              const b = balancesOf(a, balance(s, a.id)), lines = entry ? linesOf(entry).filter((l) => l.account === a.id) : [], set = b.posted - b.available, whole = Math.max(Math.abs(b.posted), 1);
              return (
                <li key={a.id} className={`rounded-md border p-2.5 ${lines.length ? "border-ink" : "border-line"}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-medium">{a.name} <span className="text-[13px] font-normal text-soft">{a.currency} {a.type}, {NORMAL[a.type]} normal</span></span><span className="font-semibold tabular-nums">{format(b.posted, a.currency)}</span></div>
                  {(set > 0 || b.pending !== b.posted) && <><div className="mt-1.5 flex h-1.5 bg-raised" aria-hidden><span className="bg-money" style={{ width: `${(Math.max(0, b.available) / whole) * 100}%` }} /><span className="bg-warn" style={{ width: `${(set / whole) * 100}%` }} /></div><p className="mt-1 text-[13px] tabular-nums text-soft">Available {format(b.available, a.currency)}, after pending {format(b.pending, a.currency)}</p></>}
                  {lines.map((l) => <p key={l.side} className="mt-1 text-[13px] tabular-nums"><span className={l.side === "debit" ? "text-accent" : "text-accent2"}>{l.side === "debit" ? "Debit" : "Credit"} {format(l.amount, a.currency)}</span> <span className="text-soft">in entry {picked}{entry.post.length ? "" : entry.hold.length ? ", set aside" : ", released"}</span></p>)}
                </li>);
            })}</ul></section>
          <section aria-label="Journal"><h3 className="font-semibold">Journal, newest first</h3>
            <ol reversed className="mt-3 max-h-[46rem] overflow-y-auto pr-1 pt-1"><AnimatePresence initial={false}>{[...s.journal].reverse().map((e) => {
              const on = e.seq === picked, unread = down && e.seq > (replayed ?? 0), first = linesOf(e)[0], cur = account(s, first.account)!.currency, by = s.reversed.get(e.seq), status = s.holds.get(e.seq)?.status;
              const broken = bad(e.seq);
              return (
                <motion.li key={e.seq} initial={{ opacity: 0, y: still ? 0 : -12 }} animate={{ opacity: unread ? 0.7 : 1, y: 0 }} className="px-1">
                  <div className={`rounded-md border ${broken ? "border-bad bg-bad/10" : on ? "border-ink bg-raised" : "border-line"}`}>
                    <button type="button" aria-expanded={on} onClick={() => setPicked(e.seq)} className="grid min-h-11 w-full grid-cols-[2rem_1fr_auto] items-baseline gap-2 px-3 py-2 text-left">
                      <span className="font-mono text-[13px] text-soft">{e.seq}</span><span className="min-w-0"><span className="font-medium">{KINDS[e.kind]}</span> <span className="text-sm text-soft">{e.note}</span>{by && <span className="text-sm text-warn"> reversed by {by}</span>}{status && <span className="text-sm text-warn"> {status}</span>}{broken && <span className="text-sm font-semibold text-bad"> suspect</span>}</span><span className="text-sm tabular-nums">{format(first.amount, cur)}</span></button>
                    {on && <div className="border-t border-line px-3 pb-3 pt-2 text-sm">
                      <table className="w-full tabular-nums"><thead className="text-left text-[13px] text-soft"><tr><th className="font-normal">Account</th><th className="text-right font-normal">Debit</th><th className="text-right font-normal">Credit</th></tr></thead><tbody>{linesOf(e).map((l, i) => { const a = account(s, l.account)!; return <tr key={i} className="border-t border-line"><td className="py-1">{a.name} <span className="text-soft">{a.currency}</span></td><td className="text-right text-accent">{l.side === "debit" && format(l.amount, a.currency)}</td><td className="text-right text-accent2">{l.side === "credit" && format(l.amount, a.currency)}</td></tr>; })}</tbody></table>
                      <p className="mt-2 break-all font-mono text-[12px] text-soft">keys {e.keys.slice(0, 3).map((k) => k.key).join(", ")}{e.keys.length > 3 && ` and ${e.keys.length - 3} more`}<br />previous {e.prev.slice(0, 16)}<br />hash {e.hash.slice(0, 16)}{e.rate && <><br />rate {e.rate.price} {e.rate.from}/{e.rate.to}, {e.rate.source}, at {e.rate.at} s</>}</p>
                      <div className="mt-2 flex flex-wrap gap-2">{heldBy?.status === "open" ? <><button type="button" className="btn" disabled={stopped} onClick={() => act(capture(s, { key: `cap-${n}`, hold: e.seq }), "The hold became a real transfer.")}>Capture all</button><button type="button" className="btn" disabled={stopped} onClick={() => act(capture(s, { key: `cap-${n}`, hold: e.seq, amount: Math.ceil(first.amount / 2) }), "Half was captured. The other half was released in the same entry.")}>Capture half</button><button type="button" className="btn" disabled={stopped} onClick={() => act(voidHold(s, { key: `void-${n}`, hold: e.seq }), "The hold was released. No money moved.")}>Void</button></>
                        : e.post.length > 0 && e.kind !== "reversal" && !by && <button type="button" className="btn" disabled={stopped} onClick={() => act(reverse(s, { key: `rev-${n}`, seq: e.seq, why: `Undo entry ${e.seq}` }), `Entry ${e.seq} is untouched. A new entry with its sides swapped cancels it.`)}>Reverse</button>}</div></div>}
                  </div>
                  {e.seq > 1 && <div className={`ml-3 flex h-6 items-center gap-1.5 font-mono text-[11px] ${bad(e.seq - 1) ? "text-bad" : "text-soft"}`}>{bad(e.seq - 1) ? <Link2Off size={14} aria-hidden /> : <Link2 size={14} aria-hidden />}{e.prev.slice(0, 8)}{s.anchors.some((a) => a.seq === e.seq - 1) && <span className="font-sans">copy kept outside</span>}</div>}
                </motion.li>);
            })}</AnimatePresence></ol></section>
        </div>
        <p className="mt-5 text-sm text-soft">The ledger, its hashes and its checks run in your browser. The workers, the disk and the replica are simulated, and all names are invented.</p>
      </div>
    </Motion>
  );
}
