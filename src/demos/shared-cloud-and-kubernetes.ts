export type Change = "nothing" | "source" | "packages" | "base";
type Step = { id: string; text: string; seconds: number; reads?: Change; needs: string[] };
/** Times are invented but in realistic proportion. `reads` names the outside content a step depends on. */
export const STEPS: Record<string, Step> = {
  from: { id: "from", text: "FROM node:26-slim", seconds: 12, reads: "base", needs: [] },
  tools: { id: "tools", text: "RUN apt-get install -y curl", seconds: 18, needs: [] },
  manifest: { id: "manifest", text: "COPY package*.json ./", seconds: 1, reads: "packages", needs: [] },
  install: { id: "install", text: "RUN npm ci", seconds: 40, needs: ["manifest"] },
  source: { id: "source", text: "COPY src ./src", seconds: 1, reads: "source", needs: [] },
  build: { id: "build", text: "RUN npm run build", seconds: 25, needs: ["install", "source"] },
};
export type Line = Step & { state: "cached" | "rebuilt" | "failed" | "skipped"; key: string; why: string };
const hash = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16).padStart(8, "0"); };
/** A layer's key covers its instruction, the content it reads and the key of the layer below. */
function keys(order: string[], change: Change) { let parent = ""; return order.map((id) => { const s = STEPS[id]; parent = hash(`${parent}|${s.text}|${s.reads ? (s.reads === change ? "v2" : "v1") : ""}`); return parent; }); }
/** Builds once to fill the cache, applies the change, and builds again in the same order. */
export function build(order: string[], change: Change) {
  const cache = new Set(keys(order, "nothing")), now = keys(order, change); let broken = false, missed = false;
  const lines: Line[] = order.map((id, i) => {
    const s = STEPS[id], missing = s.needs.filter((n) => !order.slice(0, i).includes(n)).map((n) => STEPS[n].text);
    if (broken) return { ...s, key: now[i], state: "skipped", why: "never reached" };
    if (missing.length) { broken = true; return { ...s, key: now[i], state: "failed", why: `needs ${missing.join(" and ")} first` }; }
    const hit = cache.has(now[i]), why = hit ? "same key as last time" : missed ? "a layer below it changed" : "its own input changed";
    missed ||= !hit; return { ...s, key: now[i], state: hit ? "cached" : "rebuilt", why };
  });
  return { lines, ok: !broken, seconds: lines.reduce((a, l) => a + (l.state === "rebuilt" ? l.seconds : 0), 0) };
}
function* orders(rest: string[], done: string[] = []): Generator<string[]> { if (!rest.length) yield done; for (const id of rest) if (STEPS[id].needs.every((n) => done.includes(n))) yield* orders(rest.filter((r) => r !== id), [...done, id]); }
/** Tries every order that builds, with FROM first, and weighs changes by how often they happen: source mostly, packages sometimes. */
export function best() {
  let top = { order: [] as string[], cost: Infinity };
  for (const tail of orders(Object.keys(STEPS).filter((k) => k !== "from"), ["from"])) { const cost = build(tail, "source").seconds * 9 + build(tail, "packages").seconds; if (cost < top.cost) top = { order: tail, cost }; }
  return top.order;
}
