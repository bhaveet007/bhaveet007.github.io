import { HOP_MS, isSlow, KINDS, waiting, type Hop, type Kind, type Sim } from "./engine.ts";
import { draw } from "./primitives.ts";
const W = 340, COL = 110, SHOWN = 96, PER_ROW = 12;
const colour: Record<Kind, string> = { checkout: "var(--color-data)", browse: "var(--color-traffic)" };
const middle = (r: number) => 10 + r * COL + 50;

/** Everything drawn here is read from the simulation: each dot in a queue is a waiting request, each cell is a worker. */
export function Flow({ sim, still, title }: { sim: Sim; still: boolean; title: string }) {
  const slow = isSlow(sim), last = sim.samples.at(-1), attempts = Math.round((last?.attempts ?? 0) * 2);
  return (
    <svg viewBox={`0 0 ${W} 292`} className="-mx-2 w-[calc(100%+1rem)] sm:mx-0 sm:w-full" role="img" aria-label={`${title}: ${sim.replicas.map((r, i) => `service copy ${i + 1} has ${waiting(r)} waiting and ${r.slots.filter(Boolean).length} of ${r.slots.length} workers busy`).join("; ")}. Recommendations is ${slow ? "slow" : "normal"}.`}>
      {!still && <Moving sim={sim} />}
      <g className="text-[13.5px] sm:text-[11.5px]" fill="var(--color-soft)">
        <text x="10" y="13">Clients</text><text x="330" y="13" textAnchor="end">{attempts} attempts/s</text>
        <rect x="10" y="30" width="320" height="20" rx="5" fill="var(--color-raised)" stroke="var(--color-line)" /><text x="170" y="44" textAnchor="middle" fill="var(--color-ink)">Gateway</text>
        {sim.replicas.map((_, i) => <Replica key={i} sim={sim} i={i} />)}
        <Dependency sim={sim} kind="checkout" name="Payments" x={10} state="normal" /><Dependency sim={sim} kind="browse" name="Recommendations" x={175} state={slow ? `${sim.cfg.slowFactor}x slower` : "normal"} bad={slow} />
      </g>
    </svg>
  );
}
function Replica({ sim, i }: { sim: Sim; i: number }) {
  const r = sim.replicas[i], x = 10 + i * COL, n = waiting(r), b = r.breakers.browse.state;
  const front = KINDS.flatMap((k) => r.queue[k].slice(0, SHOWN)).sort((a, z) => a.order - z.order).slice(0, SHOWN);
  const path = (keep: (a: (typeof front)[number]) => boolean) => front.map((a, j) => (keep(a) ? `M${x + 6 + (j % PER_ROW) * 8} ${148 - Math.floor(j / PER_ROW) * 8}h0.01` : "")).join("");
  return (
    <g>
      <rect x={x} y="70" width="100" height="130" rx="6" fill="none" stroke="var(--color-line)" />
      <text x={x} y="65" fill={n > 100 ? "var(--color-bad)" : undefined}>{n.toLocaleString("en-GB")} waiting</text>
      <g strokeWidth="5.5" strokeLinecap="round" fill="none">{KINDS.map((k) => <path key={k} d={path((a) => !a.closed && a.user.kind === k)} stroke={colour[k]} />)}
        <path d={path((a) => a.closed)} stroke="var(--color-soft)" /><path d={path((a) => a.closed)} stroke="var(--color-panel)" strokeWidth="3" /></g>
      {r.slots.map((a, j) => { const cx = x + 4 + j * 11.7; return <g key={j}><rect x={cx} y="160" width="9.5" height="18" rx="2" fill={a && !a.closed ? colour[a.user.kind] : "none"} stroke={a?.closed ? "var(--color-bad)" : a ? colour[a.user.kind] : "var(--color-line)"} />{a?.closed && <path d={`M${cx + 2} 165l5.5 8m0-8l-5.5 8`} stroke="var(--color-bad)" />}</g>; })}
      <text x={x + 5} y="193" className="text-[12px] sm:text-[10.5px]">{sim.on.breaker ? <>breaker <tspan fill={b === "closed" ? "var(--color-good)" : b === "open" ? "var(--color-bad)" : "var(--color-warn)"}>{b}</tspan></> : "workers"}</text>
    </g>
  );
}
function Dependency({ sim, kind, name, x, state, bad }: { sim: Sim; kind: Kind; name: string; x: number; state: string; bad?: boolean }) {
  const d = sim.deps[kind];
  return <g><rect x={x} y="232" width="155" height="42" rx="6" fill="var(--color-raised)" stroke={bad ? "var(--color-bad)" : "var(--color-line)"} strokeWidth={bad ? 2 : 1} />
    <text x={x + 8} y="248" fill="var(--color-ink)">{name}</text><text x={x + 8} y="265" fill={bad ? "var(--color-bad)" : undefined}>{state}, {d.busy} running</text>
    <rect x={x} y="280" width="155" height="5" rx="2.5" fill="var(--color-raised)" /><rect x={x} y="280" width={(155 * d.busy) / sim.cfg.depSlots} height="5" rx="2.5" fill={colour[kind]} /></g>;
}
/** Requests on the move. Thousands of these pass in a run, so each colour is one path instead of an element per dot. */
function Moving({ sim }: { sim: Sim }) {
  const d = { checkout: "", browse: "", answered: "", refused: "" };
  for (const h of sim.hops) {
    const age = (sim.now - h.t) / HOP_MS;
    if (age < 0 || age > 1) continue;
    const [x, y] = place(h, age).map((n) => n.toFixed(1));
    if (h.leg === "refused") d.refused += `M${x} ${y}m-3-3l6 6m0-6l-6 6`; else d[h.leg === "answered" ? "answered" : h.kind] += `M${x} ${y}h0.01`;
  }
  return <g fill="none" strokeLinecap="round" strokeWidth="5.5" opacity=".85"><path d={d.checkout} stroke={colour.checkout} /><path d={d.browse} stroke={colour.browse} /><path d={d.answered} stroke="var(--color-good)" strokeWidth="4" /><path d={d.refused} stroke="var(--color-bad)" strokeWidth="1.6" /></g>;
}
function place(h: Hop, age: number): [number, number] {
  const spread = 20 + draw(h.id, 5) * 300, dep = h.kind === "checkout" ? 88 : 252;
  const [x1, y1, x2, y2] = { "to-gateway": [spread, 16, spread, 36], "to-service": [spread, 48, middle(h.r), 148], "to-dependency": [middle(h.r), 180, dep, 236], answered: [spread, 34, spread, 12], refused: [spread, 34, spread, 12] }[h.leg];
  return [x1 + (x2 - x1) * age, y1 + (y2 - y1) * age];
}
