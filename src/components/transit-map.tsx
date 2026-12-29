"use client";
import { ArrowRight, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { BuildMeta } from "@/builds/types";
import { byRail, railOf, tint } from "@/content/rails";
import { FITS, H, HUB, label, layout, MID, W } from "./map-layout";
import { Bullet } from "./transit";
import { useStill } from "./ui";
export type Station = Pick<BuildMeta, "slug" | "name" | "rail" | "problem">;
const WAIT = 3200;

/** Drives the train along each line in turn, slowing into every station. It writes to the SVG directly, so React renders only at stops. */
function useTrain(tracks: ReturnType<typeof layout<Station>>, running: boolean, arrive: (slug: string) => void) {
  const box = useRef<HTMLDivElement>(null), train = useRef<SVGGElement>(null), paths = useRef<Record<string, SVGPathElement | null>>({});
  const at = useRef<{ line: number; d: number; wait: number } | null>(null), latest = useRef(arrive);
  useEffect(() => { latest.current = arrive; });
  useEffect(() => {
    const used = tracks.filter((t) => t.stops.length);
    if (!running || !used.length || !box.current?.offsetParent) return;
    let raf = 0, last = 0, seen = false;
    // x only ever grows along a line, so a binary search finds how far along a station is.
    const reach = (p: SVGPathElement, x: number) => { let a = 0, b = p.getTotalLength(); for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (p.getPointAtLength(m).x < x) a = m; else b = m; } return b; };
    const runs = used.map((t) => { const p = paths.current[t.rail]!; return { p, rail: t.rail, from: reach(p, -320), to: reach(p, W + 320), stops: t.stops.map((s) => ({ d: reach(p, s.x), slug: s.item.slug })) }; });
    const pos = (at.current ??= { line: 0, d: runs[0].stops[0].d, wait: WAIT });
    if (pos.line >= runs.length) pos.line = 0;
    const frame = (now: number) => {
      const dt = Math.min(50, now - (last || now)), run = runs[pos.line];
      last = now;
      if (pos.wait > 0) pos.wait -= dt;
      else {
        const near = Math.min(...run.stops.map((s) => Math.abs(s.d - pos.d))), next = run.stops.find((s) => s.d > pos.d + 0.5), to = pos.d + (Math.min(420, 50 + near * 2.6) * dt) / 1000;
        if (next && to >= next.d) { pos.d = next.d; pos.wait = WAIT; latest.current(next.slug); } else pos.d = to;
        if (pos.d > run.to) { pos.line = (pos.line + 1) % runs.length; pos.d = runs[pos.line].from; }
      }
      const r = runs[pos.line], a = r.p.getPointAtLength(pos.d - 8), b = r.p.getPointAtLength(pos.d + 8);
      train.current?.setAttribute("transform", `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`);
      if (seen) raf = requestAnimationFrame(frame);
    };
    const o = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); seen = e.isIntersecting; last = 0; if (seen) raf = requestAnimationFrame(frame); });
    o.observe(box.current);
    return () => { seen = false; cancelAnimationFrame(raf); o.disconnect(); };
  }, [running, tracks]);
  return { box, train, paths };
}

export function TransitMap({ builds, areas, topics }: { builds: Station[]; areas: number; topics: number }) {
  const tracks = useMemo(() => layout(builds), [builds]), first = tracks.flatMap((t) => t.stops)[0], fits = tracks.every((t) => t.stops.length <= FITS);
  const [stop, setStop] = useState(first?.item.slug), [picked, setPicked] = useState<string | null>(null), [choice, setChoice] = useState<boolean | null>(null);
  const still = useStill(), running = choice ?? !still;
  const { box, train, paths } = useTrain(tracks, running && !picked && fits, setStop);
  const show = builds.find((b) => b.slug === (picked ?? stop)) ?? builds[0];
  return (
    <>
      <div ref={box} className={fits ? "hidden lg:block" : "hidden"} onMouseLeave={() => setPicked(null)}>
        <div className="shell"><svg viewBox={`0 0 ${W} ${H}`} className="block w-full overflow-visible" role="group" aria-label="Map of the projects. Each is a station on one of five lines.">
          <path aria-hidden d={`M250 ${H + 60}V${MID + 150}L470 ${MID - 70}H${HUB + 260}l70 70H2140`} fill="none" stroke="var(--color-raised)" strokeWidth="74" strokeLinejoin="round" />
          {tracks.map((t) => <path key={t.rail} ref={(el) => { paths.current[t.rail] = el; }} d={t.d} fill="none" stroke={tint(t.rail)} strokeWidth="10" />)}
          {tracks.map((t) => { const r = railOf(t.rail), w = 48 + r.name.length * 8.3; return <g key={t.rail}><rect x="0" y={t.y - 16} width={w} height="32" rx="16" fill={tint(t.rail)} stroke="var(--color-bg)" strokeWidth="4" /><text x="14" y={t.y + 6} fontSize="17" fontWeight="700" fill="var(--color-bg)">{r.no}<tspan dx="10">{r.name}</tspan></text></g>; })}
          <Link href="/topics" className="map-stop" aria-label={`Topics, the interchange of all five lines${topics ? `. ${topics.toLocaleString("en")} topics in ${areas} areas` : ""}`}>
            <rect x={HUB - 60} y={MID - 40} width="120" height="118" fill="transparent" /><rect className="ring" x={HUB - 13} y={MID - 37} width="26" height="74" rx="13" fill="var(--color-panel)" stroke="var(--color-ink)" strokeWidth="5" />
            <text x={HUB} y={MID + 60} textAnchor="middle" fontSize="17" fontWeight="700" fill="var(--color-ink)">Topics</text>{topics > 0 && <text x={HUB} y={MID + 79} textAnchor="middle" fontSize="14.5" fill="var(--color-soft)">{topics.toLocaleString("en")} on all lines</text>}
          </Link>
          <g ref={train} aria-hidden transform={first ? `translate(${first.x} ${first.y})` : undefined} className={first ? "" : "hidden"}><rect x="-31" y="-11" width="62" height="22" rx="8" fill="var(--color-ink)" stroke="var(--color-bg)" strokeWidth="3" />{[-21, -7, 7].map((x) => <rect key={x} x={x} y="-5" width="10" height="7" rx="1.5" fill="var(--color-bg)" />)}<rect x="22" y="-5" width="4" height="10" rx="1.5" fill="var(--color-warn)" /></g>
          {tracks.flatMap((t) => t.stops.map(({ item, x, y, below }) => { const on = show?.slug === item.slug, { lines, top, box } = label(item.name, x, y, below); return (
            <Link key={item.slug} href={`/builds/${item.slug}`} className="map-stop" data-on={on || undefined} aria-label={`${item.name}, ${railOf(t.rail).name} line. ${item.problem}`} onMouseEnter={() => setPicked(item.slug)} onFocus={() => setPicked(item.slug)} onBlur={() => setPicked(null)}
              // A finger has no hover, so the first tap shows the problem and the second opens the project.
              onPointerDown={(e) => { if (e.pointerType === "touch") e.currentTarget.dataset.tap = picked === item.slug ? "" : "first"; }} onClick={(e) => { if (e.currentTarget.dataset.tap === "first") { e.preventDefault(); setPicked(item.slug); e.currentTarget.dataset.tap = ""; } }}>
              <rect x={box[0]} y={box[1]} width={box[2] - box[0]} height={box[3] - box[1]} fill="transparent" /><circle cx={x} cy={y} r="24" fill="transparent" />
              <circle className="ring" cx={x} cy={y} r={on ? 14 : 11} fill="var(--color-panel)" stroke="var(--color-ink)" strokeWidth="5" />{on && <circle cx={x} cy={y} r="5.5" fill={tint(t.rail)} />}
              <text textAnchor="middle" fontSize="17" fontWeight={on ? 800 : 600} fill="var(--color-ink)">{lines.map((l, i) => <tspan key={l} x={x} y={top + i * 19}>{l}</tspan>)}</text>
            </Link>); }))}
        </svg></div>
        {show && <div className="relative border-y border-line bg-panel"><div className="shell grid min-h-28 grid-cols-[auto_1fr_auto] items-center gap-6 py-5"><Bullet rail={show.rail} size="size-14 text-3xl" />
          <p><strong className="block text-xl font-bold">{show.name}</strong><span className="line-clamp-2 text-soft">{show.problem}</span></p>
          <div className="flex gap-2"><Link className="btn btn-main" href={`/builds/${show.slug}`}>Open project<ArrowRight size={16} aria-hidden /></Link><button type="button" className="btn w-36 whitespace-nowrap" onClick={() => { setPicked(null); setChoice(!running); }}>{running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{running ? "Hold train" : "Run train"}</button></div></div></div>}
      </div>
      <div className={`shell gap-x-10 pb-10 md:columns-2 ${fits ? "lg:hidden" : ""}`}>{byRail(builds).map((r) => (
        <section key={r.id} className="break-inside-avoid pb-7" style={{ "--rail": tint(r.id) } as React.CSSProperties}>
          <h3 className="flex items-center gap-3 text-lg font-bold"><Bullet rail={r.id} size="size-8 text-base" />{r.name} line</h3>
          <ul className="rail-list">{r.items.map((b) => <li key={b.slug}><details name="station"><summary><span aria-hidden className="stop-ring" /><span className="py-1.5 font-semibold leading-snug">{b.name}</span></summary><div className="pb-4 pl-11"><p className="text-soft">{b.problem}</p><Link className="btn btn-main mt-3" href={`/builds/${b.slug}`}>Open project<ArrowRight size={16} aria-hidden /></Link></div></details></li>)}</ul>
        </section>))}</div>
    </>
  );
}
