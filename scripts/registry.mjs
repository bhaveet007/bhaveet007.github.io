// Finds every build, topic area and demo, and writes the import lists the pages use.
import { existsSync, readdirSync, writeFileSync } from "node:fs";
const id = (s) => s.replace(/-(.)/g, (_, c) => c.toUpperCase());
const slugs = (dir, ext) => readdirSync(`src/${dir}`).filter((f) => f.endsWith(ext) && !/^(types|shared)/.test(f)).map((f) => f.slice(0, -ext.length)).sort();
const builds = readdirSync("src/builds", { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`src/builds/${d.name}/meta.ts`) && existsSync(`src/builds/${d.name}/demo.tsx`)).map((d) => d.name).sort();
const areas = slugs("topics", ".ts"), demos = slugs("demos", ".tsx");
const lazy = (name, list, path) => `"use client";\nimport dynamic from "next/dynamic";\nimport type { ComponentType } from "react";\nexport const ${name}: Record<string, ComponentType> = {\n${list.map((s) => `  "${s}": dynamic(() => import("@/${path(s)}")),`).join("\n")}\n};\n`;
const list = (name, type, from, items, path) => `import type { ${type} } from "@/${from}";\n${items.map((s) => `import ${id(s)} from "@/${path(s)}";`).join("\n")}\nexport const ${name}: ${type}[] = [${items.map(id).join(", ")}];\n`;
writeFileSync("src/registry/builds.ts", list("builds", "BuildMeta", "builds/types", builds, (s) => `builds/${s}/meta`));
writeFileSync("src/registry/build-demos.tsx", lazy("buildDemos", builds, (s) => `builds/${s}/demo`));
writeFileSync("src/registry/topics.ts", list("areas", "Area", "topics/types", areas, (s) => `topics/${s}`));
writeFileSync("src/registry/topic-demos.tsx", lazy("topicDemos", demos, (s) => `demos/${s}`));
console.log(`${builds.length} builds, ${areas.length} topic areas, ${demos.length} topic demos`);
