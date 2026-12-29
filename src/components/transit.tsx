import Link from "next/link";
import type { ReactNode } from "react";
import type { Rail } from "@/builds/types";
import { railOf, tint } from "@/content/rails";

/** A line's number on its colour. Always placed beside the line's name, so it is hidden from screen readers. */
export const Bullet = ({ rail, size = "size-7 text-sm" }: { rail: Rail; size?: string }) => (
  <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-bold leading-none text-bg ${size}`} style={{ background: tint(rail) }}><span className="translate-y-[0.06em]">{railOf(rail).no}</span></span>
);

/** The track that runs in from the edge of the window and stops at a section or page title. */
export const Marker = ({ rail, children }: { rail: Rail; children?: ReactNode }) => (
  <p className="marker mb-5" style={{ "--rail": tint(rail) } as React.CSSProperties}>{children ?? `${railOf(rail).name} line`}</p>
);
export const Crumbs = ({ trail }: { trail: [label: string, href?: string][] }) => (
  <nav aria-label="Breadcrumb" className="mb-8 text-sm text-soft"><ol className="flex flex-wrap gap-x-2">{trail.map(([label, href], i) => <li key={label} className="flex gap-x-2">{i > 0 && <span aria-hidden>/</span>}{href ? <Link className="underline underline-offset-4 hover:text-ink" href={href}>{label}</Link> : <span aria-current="page" className="text-ink">{label}</span>}</li>)}</ol></nav>
);
type Stop = { rail: Rail; href: string; name: string };
/** Previous and next stations, drawn on one piece of track. */
export function Neighbours({ prev, next, label }: { prev?: Stop; next?: Stop; label: string }) {
  const side = (s: Stop | undefined, end: boolean) => s ? (
    <Link href={s.href} className={`group block py-6 ${end ? "sm:text-right" : ""}`} style={{ "--rail": tint(s.rail) } as React.CSSProperties}>
      <span className="text-sm text-soft">{end ? "Next stop" : "Previous stop"}, {railOf(s.rail).name} line</span>
      <span className={`mt-1 flex items-center gap-3 text-xl font-bold group-hover:underline underline-offset-4 ${end ? "sm:flex-row-reverse" : ""}`}><span aria-hidden className="stop-ring" />{s.name}</span>
    </Link>) : <span />;
  return <nav aria-label={label} className="mt-20 grid border-t-[6px] border-ink sm:grid-cols-2 sm:gap-10">{side(prev, false)}{side(next, true)}</nav>;
}
