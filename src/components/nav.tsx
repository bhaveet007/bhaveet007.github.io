"use client";
import { Contrast, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { profile, sections } from "@/content/profile";
import { rails, tint } from "@/content/rails";
const MENU: [label: string, href: string][] = [["Projects", "/builds"], ["Topics", "/topics"], ["Labs", "/#labs"], ["System design", "/#system"], ["AI", "/#ai"], ["Journey", "/#journey"], ["Contact", "/#contact"]];

function flipTheme() {
  const root = document.documentElement, dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch { /* Private windows may refuse storage. The choice then lasts for this page. */ }
}
/** The home page as a vertical line, for windows with room beside the content. Hidden over the hero, where the map fills the width. */
function PageLine() {
  const [active, setActive] = useState("top");
  useEffect(() => {
    const o = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach((s) => { const el = document.getElementById(s.id); if (el) o.observe(el); });
    return () => o.disconnect();
  }, []);
  return (
    <nav aria-label="On this page" className={`panel fixed left-4 top-1/2 z-30 hidden -translate-y-1/2 px-3 py-2 min-[1640px]:block ${active === "top" ? "invisible" : ""}`}>
      <ul className="relative before:absolute before:bottom-4 before:left-[7px] before:top-4 before:w-1.5 before:bg-accent before:content-['']">{sections.map((s) => { const on = s.id === active; return (
        <li key={s.id}><a href={`#${s.id}`} aria-current={on ? "location" : undefined} className={`relative flex items-center gap-3 py-1.5 text-[14px] leading-tight hover:text-ink ${on ? "font-bold text-ink" : "text-soft"}`}>
          <span aria-hidden className={`size-5 shrink-0 rounded-full border-4 ${on ? "border-ink bg-accent2" : "scale-[0.65] border-accent bg-bg"}`} />{s.label}</a></li>); })}</ul>
    </nav>
  );
}
export function Nav() {
  const path = usePathname(), [open, setOpen] = useState(false);
  const here = (href: string) => !href.includes("#") && path.startsWith(href);
  const link = ([label, href]: [string, string]) => <Link key={href} href={href} aria-current={here(href) ? "page" : undefined} onClick={() => setOpen(false)} className={`flex min-h-11 items-center rounded px-3 font-medium underline-offset-[6px] hover:underline ${here(href) ? "font-bold underline decoration-accent decoration-[3px]" : ""}`}>{label}</Link>;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-panel focus:p-3">Skip to content</a>
      <header className="sticky top-0 z-40 bg-panel" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
        <div className="shell flex h-16 items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3 text-lg font-extrabold leading-none"><svg aria-hidden viewBox="0 0 32 32" className="size-8"><path d="M1 22h9l12-12h9" fill="none" stroke="var(--color-accent)" strokeWidth="6" /><circle cx="16" cy="16" r="6.5" fill="var(--color-panel)" stroke="currentColor" strokeWidth="4" /></svg><span className="translate-y-[0.06em]">{profile.name}</span></Link>
          <div className="flex items-center gap-1"><nav aria-label="Main" className="hidden items-center lg:flex">{MENU.map(link)}</nav>
            <button type="button" className="grid size-11 place-items-center rounded hover:bg-raised" onClick={flipTheme} aria-label="Switch between light and dark" title="Switch between light and dark"><Contrast size={20} aria-hidden /></button>
            <button type="button" className="grid size-11 place-items-center rounded hover:bg-raised lg:hidden" aria-expanded={open} aria-controls="menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>{open ? <X size={24} aria-hidden /> : <Menu size={24} aria-hidden />}</button></div>
        </div>
        {open && <nav id="menu" aria-label="Main" className="shell absolute inset-x-0 top-full grid border-b border-line bg-panel pb-4 pt-2 text-lg shadow-lg lg:hidden">{MENU.map(link)}<a className="btn btn-main mt-3" href={profile.resume} download>Download résumé</a></nav>}
        <div aria-hidden className="grid h-1 grid-cols-5">{rails.map((r) => <span key={r.id} style={{ background: tint(r.id) }} />)}</div>
      </header>
      {path === "/" && <PageLine />}
    </>
  );
}
