import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Live } from "@/components/live";
import { Nav } from "@/components/nav";
import { Crumbs, Marker, Neighbours } from "@/components/transit";
import { inOrder, tint, topicIds } from "@/content/rails";
import { areas } from "@/registry/topics";
export const dynamicParams = false;
export const generateStaticParams = () => areas.map(({ slug }) => ({ slug }));
type Props = { params: Promise<{ slug: string }> };
const get = async (p: Props["params"]) => { const { slug } = await p; return areas.find((a) => a.slug === slug)!; };
export async function generateMetadata({ params }: Props) { const a = await get(params); return { title: `${a.title}, by Bhaveet Kumar`, description: a.intro, alternates: { canonical: `/topics/${a.slug}` } }; }
const stop = (a?: (typeof areas)[0]) => a && { rail: a.rail, name: a.title, href: `/topics/${a.slug}` };
export default async function Topic({ params }: Props) {
  const a = await get(params), all = inOrder(areas), at = all.indexOf(a), ids = topicIds(a.groups.flatMap((g) => g.topics.map(([t]) => t)));
  let n = 0;
  const groups = a.groups.map((g, i) => ({ name: g.name, id: `group-${i + 1}`, topics: g.topics.map(([t, note]) => ({ t, note, id: ids[n++] })) }));
  return (
    <>
      <Nav />
      <main id="main" className="shell overflow-x-clip pb-10 pt-8">
        <Crumbs trail={[["Home", "/"], ["Topics", "/topics"], [a.title]]} />
        <Marker rail={a.rail} />
        <h1 className="text-4xl font-extrabold sm:text-6xl">{a.title}</h1>
        <p className="mt-5 max-w-[42rem] text-lg text-soft">{a.intro}</p>
        <section aria-label="Demo" className="mt-8">{a.demo === "own" ? <Live kind="topic" slug={a.slug} /> : <Link className="btn btn-main" href={a.demo.href}>{a.demo.label}<ArrowRight size={16} aria-hidden /></Link>}</section>
        <div className="mt-14 grid gap-x-14 lg:grid-cols-[15rem_minmax(0,1fr)]" style={{ "--rail": tint(a.rail) } as React.CSSProperties}>
          <nav aria-label="Groups on this page" className="hidden lg:block"><ul className="stations sticky top-24 text-[15px]">{groups.map((g) => <li key={g.id}><a href={`#${g.id}`} className="block py-1.5 pl-3 font-medium leading-snug underline-offset-4 hover:underline">{g.name}</a></li>)}</ul></nav>
          <div className="min-w-0 space-y-14">{groups.map((g) => (
            <section key={g.id} id={g.id}><h2 className="border-b-[5px] pb-2 text-2xl font-extrabold" style={{ borderColor: "var(--rail)" }}>{g.name}</h2>
              <dl className="grid gap-x-10 lg:grid-cols-2">{g.topics.map(({ t, note, id }) => <div key={id} id={id} className="topic max-w-[42rem] border-b border-line py-4"><dt className="font-semibold">{t}</dt><dd className="mt-0.5 text-soft">{note}</dd></div>)}</dl></section>))}</div>
        </div>
        <Neighbours label="More areas" prev={stop(all[at - 1])} next={stop(all[at + 1])} />
      </main>
    </>
  );
}
