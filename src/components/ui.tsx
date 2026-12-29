"use client";
import { MotionConfig } from "framer-motion";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

export const Motion = ({ children }: { children: ReactNode }) => <MotionConfig reducedMotion="user" transition={{ duration: 0.3, ease: "easeOut" }}>{children}</MotionConfig>;

const QUERY = "(prefers-reduced-motion: reduce)";
const watch = (fn: () => void) => { const m = matchMedia(QUERY); m.addEventListener("change", fn); return () => m.removeEventListener("change", fn); };
/** Whether the visitor prefers reduced motion. Starts as false so the first render matches the server's HTML. */
export const useStill = () => useSyncExternalStore(watch, () => matchMedia(QUERY).matches, () => false);

/** Calls `fn` every `ms` while running, but only when the element is on screen and the tab is visible. */
export function useClock<T extends HTMLElement>(running: boolean, ms: number, fn: () => void) {
  const ref = useRef<T>(null), latest = useRef(fn), [seen, setSeen] = useState(false);
  useEffect(() => { latest.current = fn; });
  useEffect(() => {
    if (!ref.current) return;
    const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.05 });
    o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!running || !seen) return;
    const t = setInterval(() => { if (!document.hidden) latest.current(); }, ms);
    return () => clearInterval(t);
  }, [running, seen, ms]);
  return ref;
}
export function Slider({ label, value, min, max, step = 1, unit = "", onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (n: number) => void }) {
  return (
    <label className="block text-sm">
      <span className="flex justify-between"><span className="text-soft">{label}</span><span className="tabular-nums">{value}{unit}</span></span>
      <input type="range" className="mt-1 h-8 w-full accent-accent" {...{ min, max, step, value }} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}
export const Stat = ({ label, value, tone = "" }: { label: string; value: ReactNode; tone?: string }) => (
  <div><dt className="label">{label}</dt><dd className={`text-xl font-semibold tabular-nums ${tone}`}>{value}</dd></div>
);
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2">{options.map((o) => <button key={o.id} type="button" className="btn" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>)}</div>;
}
/** The running commentary. Announced politely, so screen reader users follow the simulation too. */
export const Note = ({ children, tone = "border-accent" }: { children: ReactNode; tone?: string }) => <p role="status" className={`min-h-14 border-l-2 pl-4 ${tone}`}>{children}</p>;
