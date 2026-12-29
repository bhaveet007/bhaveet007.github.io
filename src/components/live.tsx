"use client";
import { buildDemos } from "@/registry/build-demos";
import { topicDemos } from "@/registry/topic-demos";
/** Loads one demo's code only on the page that shows it. */
export function Live({ kind, slug }: { kind: "build" | "topic"; slug: string }) {
  const Demo = (kind === "build" ? buildDemos : topicDemos)[slug];
  return Demo ? <Demo /> : null;
}
