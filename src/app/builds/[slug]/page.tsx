import { Code } from "@/components/code";
import { Live } from "@/components/live";
import { Nav } from "@/components/nav";
import { Crumbs, Marker, Neighbours } from "@/components/transit";
import { inOrder, tint } from "@/content/rails";
import { builds } from "@/registry/builds";
export const dynamicParams = false;
export const generateStaticParams = () => builds.map(({ slug }) => ({ slug }));
type Props = { params: Promise<{ slug: string }> };
const get = async (p: Props["params"]) => { const { slug } = await p; return builds.find((b) => b.slug === slug)!; };
export async function generateMetadata({ params }: Props) { const b = await get(params); return { title: `${b.name}, by Bhaveet Kumar`, description: b.problem, alternates: { canonical: `/builds/${b.slug}` } }; }
const stop = (b?: (typeof builds)[0]) => b && { rail: b.rail, name: b.name, href: `/builds/${b.slug}` };
export default async function Build({ params }: Props) {
  const b = await get(params), all = inOrder(builds), at = all.indexOf(b);
  return (
    <>
      <Nav />
      <main id="main" className="shell overflow-x-clip pb-10 pt-8">
        <Crumbs trail={[["Home", "/"], ["Projects", "/builds"], [b.name]]} />
        <Marker rail={b.rail} />
        <div className="grid gap-x-16 gap-y-5 lg:grid-cols-[1fr_1.1fr]"><h1 className="text-4xl font-extrabold sm:text-6xl">{b.name}</h1>
          <div className="max-w-[42rem]"><p className="text-xl font-semibold leading-snug">{b.problem}</p><p className="mt-3 text-lg text-soft">{b.summary}</p></div></div>
        <section className="mt-10"><h2 className="text-xl font-bold">Try this</h2><ol className="mt-3 grid gap-x-10 gap-y-3 md:grid-cols-2">{b.tryThis.map((t, i) => <li key={t} className="flex gap-3"><span aria-hidden className="w-5 shrink-0 font-bold">{i + 1}.</span>{t}</li>)}</ol></section>
        <section aria-label="Live demo" className="mt-8"><Live kind="build" slug={b.slug} /></section>
        <div className="mt-16 grid gap-x-16 gap-y-12 lg:grid-cols-[1fr_1.1fr]">
          <section><h2 className="text-2xl font-extrabold">Decisions</h2><dl className="mt-5 max-w-[42rem] space-y-5">{b.decisions.map(([t, d]) => <div key={t}><dt className="font-semibold">{t}</dt><dd className="mt-0.5 text-soft">{d}</dd></div>)}</dl></section>
          <div className="min-w-0 space-y-12"><section><h2 className="mb-5 text-2xl font-extrabold">From the engine</h2><Code code={b.excerpt} lang="ts" file="engine.ts" /><p className="mt-4"><a className="font-semibold underline underline-offset-4" href={`https://github.com/bhaveet007/bhaveet007.github.io/tree/source/src/builds/${b.slug}`}>Read the source and tests</a></p></section>
            <section><h2 className="text-2xl font-extrabold">Limits</h2><ul className="mt-4 max-w-[42rem] list-disc space-y-2 pl-5 text-soft">{b.limits.map((t) => <li key={t}>{t}</li>)}</ul></section></div>
        </div>
        {b.topics.length > 0 && <section className="mt-14"><h2 className="text-2xl font-extrabold">Topics it covers</h2><ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">{b.topics.map((t) => <li key={t} className="flex items-center gap-2"><span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: tint(b.rail) }} />{t}</li>)}</ul></section>}
        <Neighbours label="More projects" prev={stop(all[at - 1])} next={stop(all[at + 1])} />
      </main>
    </>
  );
}
