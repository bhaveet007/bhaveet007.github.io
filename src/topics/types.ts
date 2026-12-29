import type { Rail } from "../builds/types";
/** `demo` is "own" when src/demos/<slug>.tsx exists, or a link to a build or a home page lab. */
export type Area = { slug: string; title: string; rail: Rail; intro: string; demo: "own" | { href: string; label: string }; groups: { name: string; topics: [name: string, note: string][] }[] };
