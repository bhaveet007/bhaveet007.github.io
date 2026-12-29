import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "@/components/nav";
import { Bullet, Crumbs } from "@/components/transit";
import { byRail, tint } from "@/content/rails";
import { builds } from "@/registry/builds";
const about = "Engineering problems you can run, break and inspect in the browser. Each project shows its decisions, its limits and its source.";
export const metadata: Metadata = { title: "Projects, by Bhaveet Kumar", description: about, alternates: { canonical: "/builds" } };
export default function Builds() {
  return (
    <>
      <Nav />
      <main id="main" className="shell overflow-x-clip pb-20 pt-8">
        <Crumbs trail={[["Home", "/"], ["Projects"]]} />
        <h1 className="text-5xl font-extrabold sm:text-7xl">Projects</h1><p className="mt-5 max-w-[40rem] text-lg text-soft">{about}</p>
        <div className="mt-14 space-y-14">{byRail(builds).map((r) => (
          <section key={r.id} className="grid gap-x-10 gap-y-2 lg:grid-cols-[17rem_1fr]" style={{ "--rail": tint(r.id) } as React.CSSProperties}>
            <header className="flex items-start gap-4"><Bullet rail={r.id} size="size-12 text-2xl" /><div><h2 className="text-2xl font-extrabold">{r.name} line</h2><p className="text-soft">{r.about}</p></div></header>
            <ul className="stations">{r.items.map((b) => <li key={b.slug}><Link href={`/builds/${b.slug}`} className="group block rounded p-4 hover:bg-panel sm:pr-6"><span className="flex items-center justify-between gap-4 text-2xl font-bold leading-tight underline-offset-4 group-hover:underline">{b.name}<ArrowRight aria-hidden className="shrink-0 transition-transform group-hover:translate-x-1" /></span><span className="mt-2 block max-w-[44rem]">{b.problem}</span><span className="mt-1 block max-w-[44rem] text-soft">{b.summary}</span></Link></li>)}</ul>
          </section>))}</div>
      </main>
    </>
  );
}
