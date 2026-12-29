"use client";
import { Search } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import type { Rail } from "@/builds/types";
import { byRail, rails, tint, topicIds } from "@/content/rails";
import { Bullet } from "./transit";
type Area = { slug: string; title: string; rail: Rail; groups: { name: string; topics: string[] }[] };
const FIRST = 80;
const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
/** Marks the first place the search text appears in a name. */
function Hit({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q) : -1;
  return i < 0 ? <>{text}</> : <>{text.slice(0, i)}<mark className="rounded-sm bg-accent/20 text-ink">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}
export function TopicSearch({ areas }: { areas: Area[] }) {
  const [typed, setTyped] = useState(""), [line, setLine] = useState<Rail | "all">("all"), [all, setAll] = useState(false), text = useDeferredValue(typed);
  const flat = useMemo(() => areas.flatMap((a) => { const names = a.groups.flatMap((g) => g.topics.map((t) => [t, g.name])), ids = topicIds(names.map(([t]) => t)); return names.map(([name, group], i) => ({ name, id: ids[i], area: a, key: fold(name), near: fold(`${name} ${group} ${a.title}`) })); }), [areas]);
  // The search lives in the address, so Back from a topic returns to the same results.
  useEffect(() => { const p = new URLSearchParams(location.search), l = p.get("line"); setTyped(p.get("q") ?? ""); if (rails.some((r) => r.id === l)) setLine(l as Rail); }, []);
  const remember = (q: string, l: string) => { const p = new URLSearchParams(); if (q) p.set("q", q); if (l !== "all") p.set("line", l); history.replaceState(history.state, "", p.size ? `?${p}` : location.pathname); };
  const q = fold(text.trim()), words = q.split(/\s+/).filter(Boolean);
  const found = useMemo(() => {
    if (!words.length) return [];
    const rank = (k: string) => (k === q ? 0 : k.startsWith(q) ? 1 : k.includes(q) ? 2 : words.every((w) => k.includes(w)) ? 3 : 4);
    return flat.filter((t) => (line === "all" || t.area.rail === line) && words.every((w) => t.near.includes(w))).map((t) => ({ ...t, rank: rank(t.key) })).sort((a, b) => a.rank - b.rank);
  }, [flat, q, line]);
  const count = (a: Area) => a.groups.reduce((n, g) => n + g.topics.length, 0), shown = areas.filter((a) => line === "all" || a.rail === line);
  const chip = (id: Rail | "all", label: string) => <button key={id} type="button" className="btn shrink-0" aria-pressed={line === id} onClick={() => { setLine(id); setAll(false); remember(typed, id); }}>{id !== "all" && <Bullet rail={id} size="size-6 text-[13px] ring-2 ring-panel" />}{label}</button>;
  return (
    <>
      <div className="sticky top-[4.25rem] z-20 -mx-5 mt-8 bg-bg px-5 py-4 sm:-mx-8 sm:px-8">
        <label className="relative block max-w-[44rem]"><span className="sr-only">Search topics</span><Search aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-soft" />
          <input id="topic-search" type="search" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => { setTyped(e.target.value); setAll(false); remember(e.target.value, line); }} placeholder="Search topics, such as idempotency" className="h-14 w-full rounded-lg border-2 border-ink bg-panel pl-13 pr-4 text-lg placeholder:text-soft" /></label>
        <div role="group" aria-label="Filter by line" className="mt-3 flex gap-2 max-sm:-mx-5 max-sm:[scrollbar-width:none] max-sm:overflow-x-auto max-sm:px-5 max-sm:py-1 sm:flex-wrap">{chip("all", "All lines")}{rails.map((r) => chip(r.id, r.name))}</div>
      </div>
      <p role="status" className="mt-4 text-soft">{q ? `${found.length.toLocaleString("en")} ${found.length === 1 ? "topic matches" : "topics match"} "${text.trim()}"` : `${shown.reduce((n, a) => n + count(a), 0).toLocaleString("en")} topics in ${shown.length} areas`}</p>
      {q ? <>
        <ul className="mt-4 grid gap-x-10 border-t border-line md:grid-cols-2">{(all ? found : found.slice(0, FIRST)).map((t) => (
          <li key={`${t.area.slug}-${t.id}`} className="border-b border-line"><Link prefetch={false} href={`/topics/${t.area.slug}#${t.id}`} className="group flex items-center gap-3 py-3 hover:bg-panel"><Bullet rail={t.area.rail} /><span className="min-w-0"><span className="block font-semibold leading-snug group-hover:underline"><Hit text={t.name} q={q} /></span><span className="block text-sm text-soft">{t.area.title}</span></span></Link></li>))}</ul>
        {!found.length && <p className="mt-4 text-lg">Nothing matches. Try a shorter word{line === "all" ? "" : ", or search all lines"}.</p>}
        {!all && found.length > FIRST && <button type="button" className="btn mt-6" onClick={() => setAll(true)}>Show all {found.length.toLocaleString("en")}</button>}
      </> : <div className="mt-8 space-y-14">{byRail(shown).map((r) => (
        <section key={r.id} className="grid gap-x-10 gap-y-3 lg:grid-cols-[17rem_1fr]" style={{ "--rail": tint(r.id) } as React.CSSProperties}>
          <header className="flex items-start gap-4"><Bullet rail={r.id} size="size-12 text-2xl" /><div><h2 className="text-2xl font-extrabold">{r.name} line</h2><p className="text-soft">{r.about}</p></div></header>
          <ul className="stations">{r.items.map((a) => <li key={a.slug}><Link prefetch={false} href={`/topics/${a.slug}`} className="group block rounded px-4 py-2.5 hover:bg-panel"><span className="flex items-baseline justify-between gap-4"><span className="text-lg font-bold leading-snug underline-offset-4 group-hover:underline">{a.title}</span><span className="shrink-0 text-sm tabular-nums text-soft">{count(a)} topics</span></span><span className="line-clamp-1 text-sm text-soft">{a.groups.map((g) => g.name).join(", ")}</span></Link></li>)}</ul>
        </section>))}</div>}
    </>
  );
}
