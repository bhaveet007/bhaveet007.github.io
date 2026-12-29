"use client";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Choice, Note } from "@/components/ui";
import { parse, search, type Method } from "./shared-graphs.ts";
import { Frame, Stepper } from "./shared-problem-solving.tsx";
const MAP = parse(["............", "....~~~.....", "....~~~.....", ".S..~~~...G.", "....~~~.....", "....~~~..#..", ".....#...#..", ".........#.."]);
const METHODS: { id: Method; label: string; why: string }[] = [
  { id: "bfs", label: "Breadth-first", why: "It counts steps and ignores what each one costs, so it goes straight through mud." },
  { id: "dijkstra", label: "Dijkstra", why: "It spreads out by total cost in every direction, and the route it finds is the cheapest." },
  { id: "astar", label: "A*", why: "It adds the straight grid distance to the goal, finds an equally cheap route and settles no more cells than Dijkstra here." },
];
const BRUSHES = [{ id: "wall", label: "Wall", cost: Infinity }, { id: "mud", label: "Mud, cost 5", cost: 5 }, { id: "clear", label: "Clear, cost 1", cost: 1 }] as const;
export default function Demo() {
  const [cost, setCost] = useState(MAP.cost), [method, setMethod] = useState<Method>("astar"), [brush, setBrush] = useState<"wall" | "mud" | "clear">("wall"), [at, setAt] = useState(999), [focus, setFocus] = useState(MAP.start), board = useRef<HTMLDivElement>(null);
  const runs = useMemo(() => Object.fromEntries(METHODS.map((m) => [m.id, search({ ...MAP, cost }, m.id)])) as Record<Method, ReturnType<typeof search>>, [cost]);
  const run = runs[method], step = Math.min(at, run.order.length - 1), end = step === run.order.length - 1, seen = new Map(run.order.slice(0, step + 1).map((c, i) => [c, i])), path = new Set(end ? run.path : []);
  const paint = (c: number) => { if (c !== MAP.start && c !== MAP.goal) { const v = BRUSHES.find((b) => b.id === brush)!.cost; setCost((old) => old.map((x, i) => (i === c ? v : x))); setAt(999); } };
  const move = (e: KeyboardEvent, c: number) => { const x = c % MAP.w, to = e.key === "ArrowLeft" && x ? c - 1 : e.key === "ArrowRight" && x < MAP.w - 1 ? c + 1 : e.key === "ArrowUp" ? c - MAP.w : e.key === "ArrowDown" ? c + MAP.w : null; if (!e.key.startsWith("Arrow")) return; e.preventDefault(); if (to === null || to < 0 || to >= cost.length) return; setFocus(to); (board.current!.children[to] as HTMLElement).focus(); };
  return (
    <Frame title="Three ways to search the same map" foot="All three searches run in your browser each time you change the map. Moves go up, down, left and right.">
      <Choice label="Search" value={method} options={METHODS} onChange={(m) => { setMethod(m); setAt(999); }} />
      <Stepper step={step} last={run.order.length - 1} ms={120} onStep={setAt} />
      <div className="flex flex-wrap items-center gap-3"><span className="text-sm text-soft">Paint with</span><Choice label="Paint with" value={brush} options={[...BRUSHES]} onChange={setBrush} /><button type="button" className="btn" onClick={() => { setCost(MAP.cost); setAt(999); }}>Reset map</button></div>
      <div ref={board} role="group" aria-label="Map. Use the arrow keys to move and Enter to paint." className="grid max-w-2xl gap-[2px]" style={{ gridTemplateColumns: `repeat(${MAP.w}, minmax(0, 1fr))` }}>{cost.map((v, c) => { const mark = c === MAP.start ? "S" : c === MAP.goal ? "G" : v === Infinity ? "■" : path.has(c) ? "●" : v > 1 ? "~" : "", settled = seen.has(c); return (
        <button key={c} type="button" tabIndex={c === focus ? 0 : -1} onFocus={() => setFocus(c)} onKeyDown={(e) => move(e, c)} onPointerDown={(e) => { if (e.pointerType === "mouse") paint(c); }} onPointerEnter={(e) => { if (e.buttons === 1) paint(c); }} onClick={() => paint(c)}
          aria-label={`Row ${Math.floor(c / MAP.w) + 1}, column ${(c % MAP.w) + 1}: ${c === MAP.start ? "start" : c === MAP.goal ? "goal" : v === Infinity ? "wall" : v > 1 ? "mud" : "clear"}${path.has(c) ? ", on the route" : settled ? ", explored" : ""}`}
          className={`grid aspect-square place-items-center rounded-[3px] border text-sm font-semibold ${v === Infinity ? "border-soft bg-soft text-panel" : path.has(c) ? "border-good bg-good/30" : settled ? "border-accent/50 bg-accent/20" : "border-line bg-bg text-soft"} ${v > 1 && v < Infinity ? "border-dashed" : ""}`}>{mark}</button>); })}</div>
      <p className="text-sm text-soft">■ wall, ~ mud, ● route, tinted cells explored. Click, drag or use the arrow keys and Enter to paint.</p>
      <Note tone={run.cost === null ? "border-bad" : "border-accent"}>{run.cost === null ? "The goal is walled off. The search had to explore everything it could reach to know that." : METHODS.find((m) => m.id === method)!.why}</Note>
      <table className="w-full text-left text-sm"><thead className="text-soft"><tr>{["Search", "Cells explored", "Steps", "Route cost"].map((h, i) => <th key={h} className={`py-1 align-bottom font-normal ${i ? "pl-3 text-right" : ""}`}>{h}</th>)}</tr></thead><tbody>{METHODS.map((m) => { const r = runs[m.id], extra = r.cost !== null && r.cost > runs.dijkstra.cost!; return <tr key={m.id} className={`border-t border-line ${m.id === method ? "font-semibold" : ""}`}><td className="py-2">{m.label}</td><td className="text-right tabular-nums">{r.order.length}</td><td className="text-right tabular-nums">{r.cost === null ? "none" : r.path.length - 1}</td><td className={`text-right tabular-nums ${extra ? "text-warn" : ""}`}>{r.cost ?? "no route"}{extra && `, ${r.cost! - runs.dijkstra.cost!} too many`}</td></tr>; })}</tbody></table>
    </Frame>
  );
}
