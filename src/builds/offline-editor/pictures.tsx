import { useEffect, useRef } from "react";
import { holds, type Change, type World } from "./engine.ts";
import { person, SITES } from "./people.ts";

/** Messages in flight. Large dots carry changes, small ones only say what a device already has. */
export function Network({ w }: { w: World }) {
  const x = (s: string) => 50 + SITES.indexOf(s) * 100, online = (s: string) => w.devices.find((d) => d.site === s)!.online;
  return (
    <svg viewBox="0 0 300 40" className="mx-auto w-full max-w-3xl" role="img" aria-label={`Network: ${w.net.length} messages in the air. ${SITES.map((s) => `${s} is ${online(s) ? "online" : "offline"}`).join(", ")}.`}>
      {[[0, 1], [1, 2], [0, 2]].map(([a, b]) => { const up = online(SITES[a]) && online(SITES[b]); return <path key={`${a}${b}`} d={b - a === 2 ? "M50 28Q150 -18 250 28" : `M${50 + a * 100} 28H${50 + b * 100}`} fill="none" stroke={up ? "var(--color-soft)" : "var(--color-line)"} strokeWidth=".8" strokeDasharray={up ? undefined : "2 3"} />; })}
      {w.net.map((m) => { const p = Math.min(1, Math.max(0, (w.now - m.sentAt) / (m.at - m.sentAt))), a = x(m.from), b = x(m.to), far = Math.abs(a - b) > 150; return <circle key={m.n} cx={a + (b - a) * p} cy={far ? 28 * (1 - p) ** 2 - 36 * p * (1 - p) + 28 * p * p : 28} r={m.ops.length ? 2.8 : 1.2} fill={m.ops.length ? person(m.from).ink : "var(--color-soft)"} />; })}
      {SITES.map((s) => <g key={s}><circle cx={x(s)} cy="28" r="5" fill={online(s) ? person(s).ink : "var(--color-panel)"} stroke={person(s).ink} strokeWidth="1.2" />{!online(s) && <path d={`M${x(s) - 7} 35L${x(s) + 7} 21`} stroke="var(--color-warn)" strokeWidth="1.5" />}</g>)}
    </svg>
  );
}
const STEP = 124, LANE = 58, BOX = 104;
/** Who had seen what. Changes in the same column were made without knowing about each other. */
export function Graph({ w, changes, chosen, onChoose }: { w: World; changes: Change[]; chosen: string | null; onChoose: (id: string | null) => void }) {
  const ref = useRef<HTMLDivElement>(null), last = Math.max(0, ...changes.map((c) => c.column)), first = Math.max(0, last - 39);
  const shown = changes.filter((c) => c.column >= first), at = new Map(shown.map((c) => [c.id, { x: (c.column - first) * STEP + 4, y: SITES.indexOf(c.site) * LANE + 6 }]));
  useEffect(() => { ref.current?.scrollTo({ left: ref.current.scrollWidth }); }, [last]);
  return (
    <div className="grid grid-cols-[3.6rem_1fr]">
      <div className="text-sm">{SITES.map((s) => <div key={s} className="flex items-center" style={{ height: LANE }}><i className={`mr-1.5 inline-block size-2.5 rounded-full ${person(s).dot}`} />{s}</div>)}</div>
      <div ref={ref} className="overflow-x-auto rounded-lg border border-line bg-bg" tabIndex={0} role="group" aria-label="History of changes, oldest first">
        <div className="relative" style={{ width: (last - first + 1) * STEP + 4, height: LANE * 3 }}>
          <svg className="absolute inset-0 size-full" aria-hidden>{shown.flatMap((c) => c.from.map((f) => { const a = at.get(f), b = at.get(c.id)!; if (!a) return null; const x1 = a.x + BOX, y1 = a.y + 23, y2 = b.y + 23; return <path key={f + c.id} d={`M${x1} ${y1}C${x1 + 14} ${y1} ${b.x - 14} ${y2} ${b.x} ${y2}`} fill="none" stroke="var(--color-soft)" strokeWidth="1.5" />; }))}</svg>
          {shown.map((c) => { const p = at.get(c.id)!, me = person(c.site), missing = w.devices.filter((d) => !holds(d, c)).map((d) => d.site); return (
            <button key={c.id} type="button" aria-pressed={chosen === c.id} onClick={() => onChoose(chosen === c.id ? null : c.id)} title={c.label} aria-label={`${c.site}: ${c.label}. ${missing.length ? `Not yet on ${missing.join(" and ")}` : "On every device"}`} style={{ left: p.x, top: p.y, width: BOX, height: 46 }}
              className={`absolute rounded-md border px-2 text-left text-[13px] leading-tight ${me.line} ${me.style} ${chosen === c.id ? "bg-accent text-bg" : "bg-panel"}`}><span className="block truncate">{c.label}</span><span className="flex gap-1 pt-1" aria-hidden>{w.devices.map((d) => <i key={d.site} className={`size-2 rounded-full border ${person(d.site).line} ${holds(d, c) ? person(d.site).dot : ""}`} />)}</span></button>); })}
        </div>
      </div>
    </div>
  );
}
