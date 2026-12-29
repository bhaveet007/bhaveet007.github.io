"use client";
import { motion } from "framer-motion";
import { Download, Pause, Play } from "lucide-react";
import { useState } from "react";
import { heroNodes, impact, profile } from "@/content/profile";
import { TransitMap, type Station } from "./transit-map";
import { useClock, useStill } from "./ui";
export function Hero(props: { builds: Station[]; areas: number; topics: number }) {
  return (
    <section id="top" className="overflow-x-clip">
      <div className="shell pb-8 pt-9 sm:pt-11 lg:pb-3">
        <p className="mb-3 text-lg sm:text-xl"><strong className="font-extrabold">{profile.name}</strong>, {profile.role}</p>
        <h1 className="text-[2.35rem] font-extrabold leading-[1.04] sm:text-[clamp(2.75rem,5.1vw,3.85rem)]">{profile.headline.map((l) => <span key={l} className="block">{l}{" "}</span>)}</h1>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-12 gap-y-5"><p className="max-w-[38rem] text-lg leading-normal text-soft">{profile.intro} {profile.years} of experience in {profile.stack.slice(0, 2).join(", ")}, distributed systems and fintech.</p>
          <div className="flex flex-wrap gap-3"><a className="btn btn-main" href={profile.resume} download><Download size={16} aria-hidden />Download résumé</a><a className="btn" href="#projects">View projects</a><a className="btn" href="#contact">Contact me</a></div></div>
      </div>
      <TransitMap {...props} />
      <dl className="shell grid grid-cols-2 gap-x-6 gap-y-8 py-10 lg:grid-cols-4">{impact.map((m) => <div key={m.label} className="flex flex-col-reverse justify-end"><dt className="label mt-1">{m.label}</dt><dd className="whitespace-nowrap text-[1.6rem] font-extrabold leading-none tabular-nums sm:text-[2.6rem]">{m.value}</dd></div>)}</dl>
    </section>
  );
}
/** One request as a ride along a single line. */
export function RequestLine() {
  const [at, setAt] = useState(0), [picked, setPicked] = useState<number | null>(null), [choice, setChoice] = useState<boolean | null>(null), still = useStill(), running = choice ?? !still;
  const ref = useClock<HTMLDivElement>(running && picked === null, 1800, () => setAt((a) => (a + 1) % heroNodes.length));
  const show = picked ?? at, node = heroNodes[show];
  return (
    <div ref={ref} onMouseLeave={() => setPicked(null)}>
      <div className="flex items-center justify-between gap-4"><h2 className="text-2xl font-bold">One request, start to finish</h2>
        <button type="button" className="btn w-24" onClick={() => { setPicked(null); setChoice(!running); }}>{running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{running ? "Pause" : "Play"}</button></div>
      <ol className="request-line mt-6 grid sm:grid-cols-6">
        {heroNodes.map((n, i) => (
          <li key={n.id}>
            <button type="button" aria-pressed={show === i} onClick={() => setPicked(i)} onMouseEnter={() => setPicked(i)} onFocus={() => setPicked(i)} onBlur={() => setPicked(null)} className="relative flex min-h-14 w-full items-center gap-4 text-left sm:block sm:pb-2">
              <span aria-hidden className="relative block size-7 shrink-0 rounded-full border-[5px] border-ink bg-panel">{show === i && <motion.span layoutId="packet" className="absolute -inset-[3px] rounded-full bg-accent2" />}</span>
              <span className="block sm:mt-3 sm:pr-3"><span className={`block leading-tight ${show === i ? "font-bold" : "font-medium"}`}>{n.name}</span><span className="mt-0.5 block font-mono text-[13px] leading-snug text-soft">{n.tech}</span></span>
            </button>
          </li>))}
      </ol>
      <div className="mt-6 grid min-h-[8.5rem] gap-3 text-lg sm:min-h-16 sm:grid-cols-2 sm:gap-10"><p>{node.does}</p><p className="text-soft">{node.mine}</p></div>
    </div>
  );
}
