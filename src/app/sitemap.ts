import type { MetadataRoute } from "next";
import { profile } from "@/content/profile";
import { builds } from "@/registry/builds";
import { areas } from "@/registry/topics";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/builds", "/topics", ...builds.map((b) => `/builds/${b.slug}`), ...areas.map((a) => `/topics/${a.slug}`)].map((path) => ({ url: `${profile.url}${path}/` }));
}
