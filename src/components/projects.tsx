"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { principles, projects, type Project } from "@/content/projects";
import { profile } from "@/content/profile";
import { Choice, useStill } from "./ui";
function Flow({ p }: { p: Project }) {
  const still = useStill();
  return <div className="well" role="img" aria-label={`Data flow: ${p.flow.join(", then ")}`}><div className="flex flex-col items-stretch gap-1 sm:flex-row sm:items-center">{p.flow.map((n, i) => <div key={n} className="flex flex-1 flex-col items-center sm:flex-row">{i > 0 && <span className="relative mx-1 h-5 w-px bg-line sm:h-px sm:w-6">{!still && <motion.span className="absolute -left-[3px] -top-[3px] size-[7px] rounded-full bg-accent" animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: p.flow.length * 0.5, times: [0, 0.1, 0.25, 0.4], delay: i * 0.5, repeat: Infinity }} />}</span>}<span className="w-full rounded-md border border-line bg-raised px-2 py-2 text-center text-sm">{n}</span></div>)}</div></div>;
}
const Block = ({ h, children }: { h: string; children: React.ReactNode }) => <div><h4 className="font-medium">{h}</h4><div className="mt-1 text-soft">{children}</div></div>;
export function Projects() {
  const [kind, setKind] = useState<"all" | Project["kind"]>("all"), [open, setOpen] = useState<string | null>("trading");
  return (
    <div className="mt-8"><Choice label="Filter projects" value={kind} options={[{ id: "all", label: "All" }, { id: "Work", label: "Work" }, { id: "Open source", label: "Open source" }]} onChange={setKind} />
      <ul className="mt-6 border-t-[6px] border-ink">{projects.filter((p) => kind === "all" || p.kind === kind).map((p) => { const on = open === p.id; return (
        <li key={p.id} className="border-b border-line"><h3><button type="button" aria-expanded={on} aria-controls={`p-${p.id}`} onClick={() => setOpen(on ? null : p.id)} className="grid w-full gap-1 py-6 text-left sm:grid-cols-[1.3fr_1fr_auto] sm:items-baseline sm:gap-6"><span className={`text-xl font-semibold sm:text-2xl ${on ? "" : "hover:text-accent"}`}>{p.name}</span><span className="text-soft">{p.period}</span><span className="text-sm text-soft">{on ? "Close" : "Open"}</span></button></h3>
          <AnimatePresence initial={false}>{on && <motion.div id={`p-${p.id}`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="space-y-7 pb-9">
            <p className="max-w-[46rem] text-xl">{p.outcome}</p><Flow p={p} />{p.kind === "Work" && <p className="!mt-2 text-sm text-soft">Conceptual flow, not a production diagram.</p>}
            <div className="grid gap-x-10 gap-y-6 md:grid-cols-2"><Block h="Problem">{p.problem}</Block><Block h="Challenge">{p.challenge}</Block><Block h="My part">{p.contribution}</Block><Block h="Key decisions"><ul className="list-disc pl-5">{p.decisions.map((d) => <li key={d}>{d}</li>)}</ul></Block>
              {p.tradeoffs && <Block h="Trade-offs"><ul className="list-disc pl-5">{p.tradeoffs.map((d) => <li key={d}>{d}</li>)}</ul></Block>}{p.lesson && <Block h="What I learned">{p.lesson}</Block>}</div>
            <p className="font-mono text-[13px] text-soft">{p.tech.join(", ")}</p>{(p.demo || p.link) && <p className="flex flex-wrap gap-3">{p.demo && <a className="btn btn-main" href={p.demo}>Open the live demo</a>}{p.link && <a className="btn" href={p.link}>View the code on GitHub</a>}</p>}</div></motion.div>}</AnimatePresence></li>); })}</ul></div>
  );
}
export function Approach() {
  const [at, setAt] = useState(0), p = principles[at];
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.2fr]"><ul>{principles.map((x, i) => <li key={x.name}><button type="button" aria-pressed={i === at} onClick={() => setAt(i)} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} className={`w-full border-l-[6px] py-2.5 pl-4 text-left text-xl transition-colors ${i === at ? "border-accent2 text-ink" : "border-line text-soft"}`}>{x.name}</button></li>)}</ul>
      <div className="panel flex min-h-64 flex-col justify-between gap-8 p-6 sm:p-8" aria-live="polite"><p className="text-xl sm:text-2xl">{p.text}</p><motion.div key={at} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="grid gap-3 sm:grid-cols-2"><div className="well text-soft"><span className="block text-sm">Instead of</span>{p.before}</div><div className="well border-accent"><span className="block text-sm text-soft">I aim for</span>{p.after}</div></motion.div></div></div>
  );
}
export function ContactForm() {
  const [v, setV] = useState({ name: "", message: "" }), [tried, setTried] = useState(false), [copied, setCopied] = useState("");
  const missing = !v.name.trim() || !v.message.trim();
  return (
    <form noValidate className="panel space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!missing) location.href = `mailto:${profile.email}?subject=${encodeURIComponent(`Hello from ${v.name.trim()}`)}&body=${encodeURIComponent(v.message.trim())}`; }}>
      {(["name", "message"] as const).map((k) => { const bad = tried && !v[k].trim(), props = { id: k, value: v[k], "aria-invalid": bad, "aria-describedby": bad ? `${k}-error` : undefined, className: `mt-1 w-full rounded-lg border bg-bg px-3 py-2.5 ${bad ? "border-bad" : "border-line"}`, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value }) };
        return <div key={k}><label htmlFor={k}>{k === "name" ? "Your name" : "Message"}</label>{k === "name" ? <input autoComplete="name" {...props} /> : <textarea rows={5} {...props} />}{bad && <p id={`${k}-error`} className="mt-1 text-sm text-bad">{k === "name" ? "Enter your name." : "Write a short message."}</p>}</div>; })}
      <div className="flex flex-wrap gap-3"><button type="submit" className="btn btn-main">Open in your email app</button><button type="button" className="btn" onClick={() => navigator.clipboard.writeText(profile.email).then(() => setCopied("Copied"), () => setCopied(profile.email))}>{copied || "Copy my address"}</button></div>
      <p className="text-sm text-soft">Nothing is sent or stored by this site.</p>
    </form>
  );
}
