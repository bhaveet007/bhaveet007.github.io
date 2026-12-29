"use client";
import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { useMemo, useState } from "react";
import { Choice, Note, Slider, Stat, useClock, useStill } from "@/components/ui";
import { check, type Op, type Verdict } from "./checker.ts";
import { advance, change, crashNode, createWorld, currentLeader, giveUp, KEYS, name, restartNode, split, start, startStaleRead, trim, YOU, type Wire, type World } from "./cluster.ts";
import { entryAt, lastIndex, termAt, type RaftNode } from "./engine.ts";

const WARMUP = 880, COLS = 8, SPAN = 320;
const fresh = () => { const w = createWorld(2026); for (let i = 0; i < WARMUP; i++) advance(w); return w; };
const SPOTS = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 2 * Math.PI - Math.PI / 2; return { x: 200 + 138 * Math.cos(a), y: 182 + 132 * Math.sin(a) }; });
const ROLE = { leader: "Leader", candidate: "Candidate", follower: "Follower" };
const TONE = { leader: "text-good", candidate: "text-warn", follower: "text-soft" };
const MSG = { "vote?": { color: "var(--color-warn)", what: "vote request" }, vote: { color: "var(--color-warn)", what: "vote" }, "append?": { color: "var(--color-accent)", what: "log entries" }, append: { color: "var(--color-soft)", what: "reply" }, "snapshot?": { color: "var(--color-accent2)", what: "snapshot" } };
const every = (w: World, n: number) => change(w, (x) => { for (let i = 0; i < n; i++) advance(x); if (x.ops.length > 140 && check(x.ops, x.whole).ok) trim(x); });

export default function RaftDemo() {
  const still = useStill(), [w, setW] = useState(fresh), [on, setOn] = useState<boolean | null>(null), [speed, setSpeed] = useState<"1" | "4">("1"), [at, setAt] = useState("auto"), [key, setKey] = useState("x");
  const running = on ?? !still;
  const ref = useClock<HTMLDivElement>(running, 60, () => setW((x) => every(x, +speed)));
  const act = (fn: (x: World) => void) => setW((x) => change(x, fn));
  const finished = w.ops.filter((o) => o.end !== null).length, firstOp = w.ops[0]?.id;
  // The history only changes when an operation ends or old ones are dropped, so the search does not run on every tick.
  const verdict = useMemo(() => check(w.ops, w.whole), [finished, firstOp, w.whole]); // eslint-disable-line react-hooks/exhaustive-deps
  const leader = currentLeader(w), parted = new Set(w.side).size > 1, you = w.clients[0], pin = at === "auto" ? null : +at;
  const cutLeader = (x: World) => { const l = currentLeader(x)?.id ?? 0, mate = (l + 1) % 5; split(x, x.nodes.map((n) => (n.id === l || n.id === mate ? 0 : 1))); };
  /** Jumps to the next moment a message arrives. */
  const step = () => { setOn(false); setW((x) => every(x, Math.max(1, Math.min(...x.wire.map((m) => m.due), x.now + 20) - x.now))); };
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => setOn(!running)}>{running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{running ? "Pause" : "Play"}</button>
          <button type="button" className="btn" onClick={step}><StepForward size={16} aria-hidden />Step</button>
          <Choice label="Speed" value={speed} options={[{ id: "1", label: "1x" }, { id: "4", label: "4x" }]} onChange={setSpeed} />
        </div>
        <button type="button" className="btn" onClick={() => { setW(fresh()); setAt("auto"); }}><RotateCcw size={16} aria-hidden />Reset</button>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="min-w-0"><Ring w={w} onNode={(n) => act((x) => (n.up ? crashNode : restartNode)(x, n.id))} /></div>
        <div className="min-w-0 space-y-5">
          <dl className="grid grid-cols-3 gap-4"><Stat label="Leader" value={leader ? name(leader.id) : "None"} tone={leader ? "text-good" : "text-warn"} /><Stat label="Term" value={Math.max(...w.nodes.map((n) => n.disk.term))} /><Stat label="Time" value={w.now} /></dl>
          <div><h3 className="font-medium">Break it</h3><div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn btn-main" disabled={!leader || w.scenario !== null} onClick={() => { act(startStaleRead); setOn(true); }}>Try a stale read</button>
            <button type="button" className="btn" disabled={!leader} onClick={() => leader && act((x) => crashNode(x, leader.id))}>Crash the leader</button>
            {parted ? <button type="button" className="btn" onClick={() => act((x) => split(x, x.side.map(() => 0)))}>Heal the network</button> : <button type="button" className="btn" onClick={() => act(cutLeader)}>Split the network</button>}
          </div></div>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-accent" checked={w.config.unsafeReads} onChange={(e) => { const v = e.target.checked; act((x) => { x.config.unsafeReads = v; }); }} /><span><span className="font-medium">Skip the leader check on reads (unsafe)</span><span className="block text-soft">Reads get faster. A leader that was replaced can now answer with old data.</span></span></label>
          <Slider label="Messages lost" value={Math.round(w.config.loss * 100)} min={0} max={40} step={5} unit="%" onChange={(v) => act((x) => { x.config.loss = v / 100; })} />
          <div><h3 className="font-medium">Be a client</h3><div className="mt-2 flex flex-wrap items-center gap-2">
            <Choice label="Key" value={key} options={KEYS.map((k) => ({ id: k, label: k }))} onChange={setKey} />
            <label className="text-sm"><span className="sr-only">Which node to ask</span><select className="btn" value={at} onChange={(e) => setAt(e.target.value)}><option value="auto">Find the leader</option>{w.nodes.map((n) => <option key={n.id} value={n.id}>Ask only {name(n.id)}</option>)}</select></label>
            {you.op === null ? <><button type="button" className="btn" onClick={() => act((x) => start(x, YOU, "put", key, pin))}>Write {key} = {w.writes + 1}</button><button type="button" className="btn" onClick={() => act((x) => start(x, YOU, "get", key, pin))}>Read {key}</button></>
              : <button type="button" className="btn" onClick={() => act((x) => giveUp(x, YOU))}>Waiting for an answer. Give up</button>}
          </div></div>
        </div>
      </div>

      <Logs w={w} onSide={(id) => act((x) => split(x, x.side.map((s, i) => (i === id ? 1 - s : s))))} onPower={(n) => act((x) => (n.up ? crashNode : restartNode)(x, n.id))} />
      <History w={w} verdict={verdict} onTraffic={(v) => act((x) => { for (const c of x.clients) if (c.id !== YOU) c.auto = v; })} onClear={() => act((x) => { x.ops = x.ops.filter((o) => o.end === null); x.whole = false; })} />
      <div role="log" aria-label="Recent activity" className="mt-6 min-h-32 border-t border-line pt-4 text-sm"><ul className="space-y-1">{w.events.slice(0, 5).map((e, i) => <li key={e.id} className={i ? "text-soft" : ""}><span className="tabular-nums text-soft">{e.at}</span> {e.text}</li>)}</ul></div>
      <p className="mt-4 text-sm text-soft">The Raft code really runs here, five copies of it. The network between them, the clock and the disks are simulated in your browser.</p>
    </div>
  );
}

function Ring({ w, onNode }: { w: World; onNode: (n: RaftNode) => void }) {
  const peers = w.wire.filter((m): m is Extract<Wire, { kind: "peer" }> => m.kind === "peer");
  return (
    <figure>
      <svg viewBox="10 -2 380 350" className="mx-auto block w-full max-w-[34rem]" role="group" aria-label="Five nodes in a ring">
        {SPOTS.flatMap((a, i) => SPOTS.slice(i + 1).map((b, k) => { const cut = w.side[i] !== w.side[i + 1 + k]; return <line key={`${i}-${k}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={cut ? "var(--color-bad)" : "var(--color-line)"} strokeWidth={cut ? 1 : 1.5} strokeDasharray={cut ? "2 7" : undefined} />; }))}
        {peers.map((m) => {
          const a = SPOTS[m.from], b = SPOTS[m.to], blocked = w.side[m.from] !== w.side[m.to], t = (w.now - m.sent) / (m.due - m.sent), p = blocked ? Math.min(t, 0.5) : t;
          const big = m.msg.type === "snapshot?" || (m.msg.type === "append?" && m.msg.entries.length > 0);
          return <circle key={m.id} r={big ? 6 : 3.5} fill={blocked ? "var(--color-bad)" : MSG[m.msg.type].color} opacity={blocked ? 1 - t : 1} className="transition-transform duration-75 ease-linear" style={{ transform: `translate(${a.x + (b.x - a.x) * p}px, ${a.y + (b.y - a.y) * p}px)` }} />;
        })}
        {w.nodes.map((n, i) => {
          const { x, y } = SPOTS[i], color = !n.up ? "var(--color-bad)" : n.role === "leader" ? "var(--color-good)" : n.role === "candidate" ? "var(--color-warn)" : "var(--color-line)";
          const parted = new Set(w.side).size > 1, go = () => onNode(n);
          return (
            <g key={n.id} role="button" tabIndex={0} aria-label={`${name(i)}, ${n.up ? ROLE[n.role] : "crashed"}, term ${n.disk.term}. ${n.up ? "Crash" : "Restart"} it`} className="cursor-pointer" onClick={go} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }}>
              <circle cx={x} cy={y} r={49} fill="var(--color-raised)" stroke={color} strokeWidth={n.role === "leader" || !n.up ? 3 : 2} strokeDasharray={n.up ? undefined : "5 5"} />
              <text x={x} y={y - 13} textAnchor="middle" fontSize={19} fontWeight={600} fill="var(--color-ink)">{name(i)}{parted ? (w.side[i] ? " · B" : " · A") : ""}</text>
              <text x={x} y={y + 7} textAnchor="middle" fontSize={16} fill={n.up && n.role === "follower" ? "var(--color-soft)" : color}>{n.up ? ROLE[n.role] : "Crashed"}</text>
              <text x={x} y={y + 27} textAnchor="middle" fontSize={16} fill="var(--color-soft)">term {n.disk.term}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13px] text-soft">
        {[["bg-accent", "Heartbeat, larger with entries"], ["bg-soft", "Reply"], ["bg-warn", "Vote"], ["bg-accent2", "Snapshot"], ["bg-bad", "Blocked by the split"]].map(([c, t]) => <span key={t} className="inline-flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${c}`} />{t}</span>)}
      </figcaption>
      <p className="mt-1 text-center text-sm text-soft">Select a node to crash or restart it.</p>
    </figure>
  );
}

function Logs({ w, onSide, onPower }: { w: World; onSide: (id: number) => void; onPower: (n: RaftNode) => void }) {
  const top = Math.max(COLS, ...w.nodes.map(lastIndex)), cols = Array.from({ length: COLS }, (_, i) => top - COLS + 1 + i), parted = new Set(w.side).size > 1;
  return (
    <section className="mt-7" aria-label="Logs">
      <h3 className="font-medium">Each node&apos;s log</h3>
      <p className="text-sm text-soft">Filled entries are committed. Outlined ones could still be replaced. The small number is the term.</p>
      <ol className="mt-3 space-y-2">{w.nodes.map((n) => (
        <li key={n.id} className="well grid items-center gap-x-4 gap-y-2 lg:grid-cols-[11rem_minmax(0,1fr)_auto]">
          <div className="flex justify-between gap-2 text-sm lg:block"><span><span className="font-medium">{name(n.id)}</span> <span className={n.up ? TONE[n.role] : "text-bad"}>{n.up ? ROLE[n.role] : "Crashed"}</span></span><span className="block font-mono text-[13px] text-soft">{n.up ? KEYS.map((k) => `${k}=${n.data[k] ?? "-"}`).join(" ") : "memory lost"}</span></div>
          <div className="grid grid-cols-6 gap-1 sm:grid-cols-8">{cols.map((i, c) => {
            const e = entryAt(n, i), done = i <= n.commit, folded = i <= n.disk.base.index && i > 0;
            return <span key={i} title={`Entry ${i}`} className={`min-w-0 rounded border px-1 py-1 text-center font-mono text-[12px] leading-tight ${c < 2 ? "hidden sm:block" : ""} ${e ? (done ? "border-accent bg-accent/20" : "border-warn border-dashed") : "border-line text-soft"}`}>
              <span className="block truncate">{e ? (e.cmd ? `${e.cmd.key}=${e.cmd.value}` : "start") : folded ? "snap" : "·"}</span><span className="block text-[11px] text-soft">{e ? `t${termAt(n, i)}` : " "}</span></span>;
          })}</div>
          <div className="flex gap-2"><button type="button" className="btn px-3" aria-label={`${n.up ? "Crash" : "Restart"} ${name(n.id)}`} onClick={() => onPower(n)}>{n.up ? "Crash" : "Restart"}</button><button type="button" className="btn px-3" aria-label={`Move ${name(n.id)} to the other side of the network`} onClick={() => onSide(n.id)}>{parted ? `Side ${w.side[n.id] ? "B" : "A"}` : "Cut off"}</button></div>
        </li>))}</ol>
    </section>
  );
}

const say = (o: Op) => (o.kind === "put" ? `${o.key}=${o.value}` : o.end === null ? `${o.key}?` : `${o.key}→${o.value ?? "-"}`);
function History({ w, verdict, onTraffic, onClear }: { w: World; verdict: Verdict; onTraffic: (v: boolean) => void; onClear: () => void }) {
  // After a violation the view stays on the bad read, so it does not scroll away before it can be read.
  const bad = verdict.ok ? null : verdict.culprit, right = bad ? Math.min(w.now, bad.end! + 60) : w.now, left = right - SPAN, auto = w.clients.some((c) => c.auto);
  return (
    <section className="mt-7" aria-label="Client history">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-medium">What the clients saw</h3><div className="flex flex-wrap gap-2"><button type="button" className="btn" aria-pressed={auto} onClick={() => onTraffic(!auto)}>Traffic from A and B: {auto ? "on" : "off"}</button><button type="button" className="btn" onClick={onClear}>Clear history</button></div></div>
      <div className="mt-3 space-y-2">{w.clients.map((c) => (
        <div key={c.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-2"><span className="text-sm">{c.id}</span>
          <div className="relative h-10 overflow-hidden rounded-md border border-line bg-bg"><div className="absolute inset-y-0 right-0 w-[180%] sm:w-full">{w.ops.filter((o) => o.client === c.id && (o.end ?? w.now) >= left && o.start <= right).map((o) => {
            const abandoned = o.end === null && c.op !== o.id, end = abandoned ? o.start + 40 : o.end ?? w.now, tone = o.id === bad?.id ? "border-2 border-bad bg-bad/20" : o.end === null ? "border-dashed border-warn" : o.kind === "put" ? "border-accent bg-accent/20" : "border-good bg-good/15";
            return <span key={o.id} title={`${o.kind === "put" ? "Write" : "Read"} ${say(o)}, ${o.start} to ${o.end ?? "no answer yet"}`} className={`absolute inset-y-1 overflow-hidden whitespace-nowrap rounded border px-0.5 font-mono text-[12px] leading-7 ${tone}`} style={{ left: `${(Math.max(0, o.start - left) / SPAN) * 100}%`, width: `${Math.max(1, ((end - Math.max(left, o.start)) / SPAN) * 100)}%`, minWidth: "2.1rem" }}>{say(o)}</span>;
          })}</div></div></div>))}</div>
      <p className="mt-2 text-[13px] text-soft">Each bar runs from the request to its answer. x=5 is a write, x→5 is a read that returned 5, x→- found nothing, and a dashed bar is still waiting.</p>
      <div className="mt-4"><Note tone={verdict.ok ? "border-good" : "border-bad"}>{verdict.ok ? <><span className="font-medium text-good">Linearizable.</span> One order of events explains all {verdict.checked} answers.</> : <><span className="font-medium text-bad">Violation.</span> {verdict.reason} Clear the history to check again.</>}</Note></div>
    </section>
  );
}
