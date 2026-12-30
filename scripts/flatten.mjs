// On Windows, Next exports page preload files as folders (__next.a/b.txt).
// The site asks for dotted names (__next.a.b.txt), so add those copies.
import { copyFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
const files = readdirSync("out", { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name.endsWith(".txt"));
let added = 0;
for (const f of files) {
  const parts = relative("out", join(f.parentPath, f.name)).split(sep), at = parts.findIndex((p) => p.startsWith("__next."));
  if (at < 0 || at === parts.length - 1) continue;
  copyFileSync(join("out", ...parts), join("out", ...parts.slice(0, at), parts.slice(at).join(".")));
  added++;
}
console.log(`${added} preload files named for the web`);
