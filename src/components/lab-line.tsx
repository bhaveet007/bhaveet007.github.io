"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { Rail } from "@/builds/types";
import { tint } from "@/content/rails";
type Stop = { id: string; name: string; rail: Rail; lab: ReactNode };
/** The labs share one stretch of track, one open at a time. A link such as /#kafka opens that lab and scrolls to it. */
export function LabLine({ stops }: { stops: Stop[] }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const follow = () => { const i = stops.findIndex((s) => `#${s.id}` === location.hash); if (i < 0) return; setAt(i); document.getElementById("labs")?.scrollIntoView(); };
    follow();
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);
  const go = (i: number) => { setAt(i); history.replaceState(history.state, "", `#${stops[i].id}`); };
  return (
    <>
      <div role="tablist" aria-label="Labs" className="mt-10 flex sm:grid sm:grid-cols-5" onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = (at + d + stops.length) % stops.length; go(n); document.getElementById(`lab-tab-${n}`)?.focus(); } }}>
        {stops.map((s, i) => (
          <button key={s.id} id={`lab-tab-${i}`} role="tab" type="button" aria-selected={i === at} aria-controls={s.id} tabIndex={i === at ? 0 : -1} onClick={() => go(i)} className={`group relative pb-2 text-left before:absolute before:left-0 before:top-[11px] before:h-2 before:w-full before:bg-(--rail) before:content-[''] ${i < stops.length - 1 ? "flex-auto pr-1.5" : "before:!w-4"}`} style={{ "--rail": tint(s.rail) } as React.CSSProperties}>
            <span aria-hidden className="relative grid size-[30px] place-items-center rounded-full border-[5px] border-ink bg-panel">{i === at && <span className="size-3 rounded-full bg-(--rail)" />}</span>
            <span className={`mt-2 block text-[12px] group-hover:underline sm:text-xl ${i === at ? "font-extrabold" : "font-medium text-soft"}`}>{s.name}</span>
          </button>))}
      </div>
      {stops.map((s, i) => <div key={s.id} id={s.id} role="tabpanel" aria-labelledby={`lab-tab-${i}`} hidden={i !== at} className="mt-9" style={{ "--rail": tint(s.rail) } as React.CSSProperties}>{s.lab}</div>)}
    </>
  );
}
