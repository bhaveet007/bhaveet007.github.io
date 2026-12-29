import type { ReactNode } from "react";
import type { Rail } from "@/builds/types";
import type { LabText } from "@/content/labs";
import { Code } from "./code";
import { Marker } from "./transit";
export const Heading = ({ title, children, rail }: { title: string; children: ReactNode; rail?: Rail }) => (
  <header>{rail && <Marker rail={rail} />}<div className="grid gap-x-16 gap-y-4 lg:grid-cols-[1fr_1.1fr] lg:items-end"><h2 className="text-3xl font-extrabold sm:text-[2.75rem]">{title}</h2><p className="max-w-[40rem] text-lg text-soft">{children}</p></div></header>
);
/** One lab: the demo first, then how it works beside real code. */
export function Lab({ text, children }: { text: LabText; children: ReactNode }) {
  return (
    <>
      <div className="grid gap-x-16 gap-y-3 lg:grid-cols-[1fr_1.1fr] lg:items-end"><h3 className="text-2xl font-extrabold sm:text-[2.1rem]">{text.title}</h3><p className="max-w-[40rem] text-lg text-soft">{text.problem}</p></div>
      <div className="mt-7">{children}</div>
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_1.15fr]">
        <div className="min-w-0"><h4 className="text-xl font-bold">How it works</h4>
          <ol className="stops mt-4">{text.steps.map(([t, d]) => <li key={t}><strong className="font-semibold">{t}.</strong> <span className="text-soft">{d}</span></li>)}</ol></div>
        <div className="min-w-0 space-y-5"><Code code={text.code} lang={text.lang} file={text.file} />
          <p className="text-xl font-semibold leading-snug">{text.takeaway}</p>
          <p className="text-soft"><strong className="font-semibold text-ink">Where I use {text.tech}.</strong> {text.used}</p></div>
      </div>
    </>
  );
}
