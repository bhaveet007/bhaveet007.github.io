import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { TopicSearch } from "@/components/topic-search";
import { Crumbs } from "@/components/transit";
import { inOrder } from "@/content/rails";
import { areas } from "@/registry/topics";
const about = "Short, plain explanations across backend, data, infrastructure and AI engineering, many with something to run.";
export const metadata: Metadata = { title: "Topics, by Bhaveet Kumar", description: about, alternates: { canonical: "/topics" } };
// Only names go to the browser. The notes stay on the area pages, which keeps this page light.
const index = inOrder(areas).map((a) => ({ slug: a.slug, title: a.title, rail: a.rail, groups: a.groups.map((g) => ({ name: g.name, topics: g.topics.map(([t]) => t) })) }));
export default function Topics() {
  return (
    <>
      <Nav />
      <main id="main" className="shell pb-20 pt-8">
        <Crumbs trail={[["Home", "/"], ["Topics"]]} />
        <h1 className="text-5xl font-extrabold sm:text-7xl">Topics</h1><p className="mt-5 max-w-[40rem] text-lg text-soft">{about}</p>
        <TopicSearch areas={index} />
      </main>
    </>
  );
}
