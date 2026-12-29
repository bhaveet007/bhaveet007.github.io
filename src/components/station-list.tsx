import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { Station } from "./transit-map";
import { inOrder, railOf } from "@/content/rails";
import { Bullet } from "./transit";
/** The projects as a timetable: line, name, and the problem each one solves. */
export const Timetable = ({ builds }: { builds: Station[] }) => (
  <ul className="border-t-[6px] border-ink">{inOrder(builds).map((b) => (
    <li key={b.slug} className="border-b border-line"><Link href={`/builds/${b.slug}`} className="group grid grid-cols-[auto_1fr] items-start gap-x-4 gap-y-1 py-5 hover:bg-panel sm:grid-cols-[8.5rem_1fr] lg:grid-cols-[8.5rem_1fr_1.4fr_auto] lg:items-center lg:gap-x-8">
      <span className="flex items-center gap-2 text-sm font-semibold max-sm:row-span-2"><Bullet rail={b.rail} size="size-8 text-base" /><span className="max-sm:sr-only">{railOf(b.rail).name}</span></span>
      <span className="text-xl font-bold leading-snug underline-offset-4 group-hover:underline">{b.name}</span><span className="text-soft sm:max-lg:col-start-2">{b.problem}</span><ArrowRight aria-hidden className="mr-2 transition-transform group-hover:translate-x-1 max-lg:hidden" /></Link></li>))}</ul>
);
