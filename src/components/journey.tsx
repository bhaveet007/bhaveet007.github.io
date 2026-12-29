"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { education, experience } from "@/content/experience";
export function Journey() {
  const [at, setAt] = useState(experience.length - 1), role = experience[at];
  return (
    <div className="mt-10">
      <div className="relative" role="tablist" aria-label="Career timeline" onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = (at + d + experience.length) % experience.length; setAt(n); document.getElementById(`tab-${n}`)?.focus(); } }}>
        <svg aria-hidden className="absolute inset-x-0 top-[9px] hidden h-2 w-full sm:block" preserveAspectRatio="none" viewBox="0 0 100 1"><line className="draw" pathLength="1" x1="0" x2="100" y1=".5" y2=".5" stroke="var(--color-accent)" strokeWidth="1" /></svg>
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
          {experience.map((r, i) => (
            <button key={r.id} id={`tab-${i}`} role="tab" type="button" aria-selected={i === at} aria-controls="role" tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)} className="group text-left">
              <span className="relative block size-[26px] rounded-full border-[5px] border-ink bg-panel">{i === at && <motion.span layoutId="milestone" className="absolute -inset-[2px] rounded-full bg-accent2" />}</span>
              <span className="mt-3 block text-lg font-semibold tabular-nums">{r.period}</span><span className={`block ${i === at ? "" : "text-soft group-hover:text-ink"}`}>{r.company}</span>
            </button>))}
        </div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={role.id} id="role" role="tabpanel" aria-labelledby={`tab-${at}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="panel mt-8 grid gap-8 p-6 sm:p-8 lg:grid-cols-[1fr_1.6fr]">
          <div><h3 className="text-2xl font-semibold">{role.company}</h3><p className="mt-2 text-soft">{role.summary}</p>
            <ul className="mt-5 space-y-2">{role.titles.map((t) => <li key={t.title}>{t.title}<span className="block text-sm text-soft">{t.dates}</span></li>)}</ul></div>
          <div><ul className="list-disc space-y-3 pl-5 marker:text-accent">{role.points.map((p) => <li key={p}>{p}</li>)}</ul><p className="mt-5 font-mono text-[13px] text-soft">{role.tech.join(", ")}</p></div>
        </motion.div>
      </AnimatePresence>
      <p className="mt-6 text-soft">{education}</p>
    </div>
  );
}
