// The shared document: a Fugue tree (Weidner and Kleppmann, 2023). Every character is a node that remembers which character
// it was typed next to, so a run typed by one person forms one branch and cannot be mixed into someone else's run.
export type Site = string;
export type Key = string;
export type Stamp = { wall: number; count: number; site: Site };
export type Side = "L" | "R";
export type Body =
  | { type: "insert"; parent: Key; side: Side; text: string }
  | { type: "delete"; targets: Key[] }
  /** Takes back one earlier deletion. Someone else's deletion of the same character still stands. */
  | { type: "restore"; target: Key }
  | { type: "title"; value: string };
export type Op = { site: Site; seq: number; /** The latest changes the author had seen. */ parents: Key[]; stamp: Stamp } & Body;
export type Vector = Record<Site, number>;
export type Node = { key: Key; text: string; parent: Key; side: Side; left: Key[]; right: Key[]; deletes: Set<Key> };
export type Doc = { nodes: Map<Key, Node>; /** Deletions that have been taken back. */ undone: Set<Key>; deletions: Map<Key, Key[]>; title: { value: string; stamp: Stamp } };

export const ROOT: Key = "root";
export const keyOf = (o: { site: Site; seq: number }): Key => `${o.site}.${o.seq}`;
export const parse = (k: Key) => { const i = k.lastIndexOf("."); return { site: k.slice(0, i), seq: +k.slice(i + 1) }; };
export const has = (v: Vector, k: Key) => { const { site, seq } = parse(k); return (v[site] ?? 0) >= seq; };
export const compareStamps = (a: Stamp, b: Stamp) => a.wall - b.wall || a.count - b.count || (a.site < b.site ? -1 : a.site > b.site ? 1 : 0);
/** Any fixed order works for characters typed at the same spot, as long as every device uses the same one. */
const compareKeys = (a: Key, b: Key) => { const x = parse(a), y = parse(b); return x.site < y.site ? -1 : x.site > y.site ? 1 : x.seq - y.seq; };

const node = (key: Key, text: string, parent: Key, side: Side): Node => ({ key, text, parent, side, left: [], right: [], deletes: new Set() });
export const createDoc = (): Doc => ({ nodes: new Map([[ROOT, node(ROOT, "", "", "R")]]), undone: new Set(), deletions: new Map(), title: { value: "", stamp: { wall: 0, count: 0, site: "" } } });
export const cloneDoc = (d: Doc): Doc => ({ nodes: new Map([...d.nodes].map(([k, n]) => [k, { ...n, left: [...n.left], right: [...n.right], deletes: new Set(n.deletes) }])), undone: new Set(d.undone), deletions: new Map(d.deletions), title: d.title });
export const isDead = (d: Doc, n: Node) => { for (const k of n.deletes) if (!d.undone.has(k)) return true; return false; };

/** All characters in reading order, deleted ones included. Written with a stack: a long run is a very deep tree. */
export function walk(d: Doc): Node[] {
  const out: Node[] = [], stack: { n: Node; open: boolean }[] = [{ n: d.nodes.get(ROOT)!, open: true }];
  const add = (keys: Key[]) => { for (let i = keys.length - 1; i >= 0; i--) stack.push({ n: d.nodes.get(keys[i])!, open: true }); };
  while (stack.length) {
    const { n, open } = stack.pop()!;
    if (!open) { if (n.key !== ROOT) out.push(n); continue; }
    add(n.right); stack.push({ n, open: false }); add(n.left);
  }
  return out;
}
export const visible = (d: Doc) => walk(d).filter((n) => !isDead(d, n));
export const textOf = (d: Doc) => visible(d).map((n) => n.text).join("");

/** Applies one change. Changes made at the same time give the same document in either order. */
export function applyOp(d: Doc, o: Op) {
  const key = keyOf(o);
  if (o.type === "insert") {
    if (d.nodes.has(key)) return;
    const siblings = d.nodes.get(o.parent)![o.side === "L" ? "left" : "right"];
    d.nodes.set(key, node(key, o.text, o.parent, o.side));
    let i = 0;
    while (i < siblings.length && compareKeys(siblings[i], key) < 0) i++;
    siblings.splice(i, 0, key);
  } else if (o.type === "delete") {
    d.deletions.set(key, o.targets);
    for (const t of o.targets) d.nodes.get(t)?.deletes.add(key);
  } else if (o.type === "restore") d.undone.add(o.target);
  else if (compareStamps(o.stamp, d.title.stamp) > 0) d.title = { value: o.value, stamp: o.stamp };
}
/** Where to attach a new character so that it lands right after `after`. `skip` hides tombstones about to be removed. */
export function placeAfter(d: Doc, after: Key, skip: (n: Node) => boolean): { parent: Key; side: Side } {
  const seen = walk(d).filter((n) => !skip(n)), i = after === ROOT ? -1 : seen.findIndex((n) => n.key === after);
  const open = d.nodes.get(after)!.right.some((k) => !skip(d.nodes.get(k)!));
  return open ? { parent: seen[i + 1].key, side: "L" } : { parent: after, side: "R" };
}

const deadFor = (d: Doc, n: Node, confirmed: Vector) => [...n.deletes].some((k) => !d.undone.has(k) && has(confirmed, k));
/** Deleted characters that nothing else hangs from, given which changes every device has confirmed. */
export function removable(d: Doc, confirmed: Vector): Set<Key> {
  const gone = new Set<Key>(), order: Node[] = [d.nodes.get(ROOT)!];
  for (let i = 0; i < order.length; i++) for (const k of [...order[i].left, ...order[i].right]) order.push(d.nodes.get(k)!);
  // Children come after parents in this order, so going backwards settles the children first.
  for (let i = order.length - 1; i > 0; i--) {
    const n = order[i];
    if (deadFor(d, n, confirmed) && [...n.left, ...n.right].every((k) => gone.has(k))) gone.add(n.key);
  }
  return gone;
}
/** A deleted character that later text hangs from has to keep its place, but not its letter. Returns how many were blanked. */
export function blank(d: Doc, confirmed: Vector): number {
  let count = 0;
  for (const [k, n] of d.nodes) if (n.text && deadFor(d, n, confirmed)) { d.nodes.set(k, { ...n, text: "" }); count++; }
  return count;
}
export function purge(d: Doc, keys: Set<Key>) {
  for (const k of keys) {
    const n = d.nodes.get(k)!, p = d.nodes.get(n.parent);
    if (p) { p.left = p.left.filter((x) => x !== k); p.right = p.right.filter((x) => x !== k); }
    d.nodes.delete(k);
  }
  for (const [k, targets] of d.deletions) if (!targets.some((t) => d.nodes.has(t))) { d.deletions.delete(k); d.undone.delete(k); }
}

// ---- Text ----------------------------------------------------------------------------------------------------------
const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("en", { granularity: "grapheme" }) : null;
/** Splits text into what a reader sees as single characters, so half of an emoji can never be deleted. */
export const graphemes = (s: string): string[] => (segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s));
/** Compares what a text field held with what it holds now. Whole characters only: adding an accent replaces its letter. */
export function difference(old: string[], now: string): { from: number; remove: number; insert: string } {
  const edges = new Set([0]); let at = 0;
  for (const g of graphemes(now)) edges.add((at += g.length));
  let from = 0, start = 0;
  while (from < old.length && now.startsWith(old[from], start)) start += old[from++].length;
  while (from > 0 && !edges.has(start)) start -= old[--from].length;
  let keep = 0, end = now.length;
  while (keep < old.length - from && end - old[old.length - 1 - keep].length >= start && now.startsWith(old[old.length - 1 - keep], end - old[old.length - 1 - keep].length)) end -= old[old.length - 1 - keep++].length;
  while (keep > 0 && !edges.has(end)) end += old[old.length - keep--].length;
  return { from, remove: old.length - from - keep, insert: now.slice(start, end) };
}

// ---- Merkle tree over the visible text -----------------------------------------------------------------------------
export const LEAF = 8;
function hash(s: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, "0") + (a >>> 0).toString(16).padStart(8, "0");
}
/** Levels from the root down. The first leaf is the title, and each later one covers eight characters. */
export function merkle(d: Doc): string[][] {
  const xs = visible(d), leaves = [hash(`${d.title.value}|${d.title.stamp.site}`)];
  for (let i = 0; i < xs.length; i += LEAF) leaves.push(hash(xs.slice(i, i + LEAF).map((n) => `${n.key}=${n.text}`).join("|")));
  const levels = [leaves];
  while (levels[0].length > 1) { const up: string[] = []; for (let i = 0; i < levels[0].length; i += 2) up.push(hash(levels[0][i] + (levels[0][i + 1] ?? ""))); levels.unshift(up); }
  return levels;
}
/** Follows only the branches whose hashes differ. Returns the leaves that differ and how many hashes it had to compare. */
export function compareTrees(a: string[][], b: string[][]): { leaves: number[]; compared: number } {
  if (a.length !== b.length) return { leaves: a.at(-1)!.map((_, i) => i), compared: 1 };
  let look = [0], compared = 0;
  for (let level = 0; level < a.length; level++) {
    compared += look.length;
    const differ = look.filter((i) => a[level][i] !== b[level][i]);
    if (level === a.length - 1) return { leaves: differ, compared };
    look = differ.flatMap((i) => [2 * i, 2 * i + 1]).filter((i) => i < Math.max(a[level + 1].length, b[level + 1].length));
  }
  return { leaves: [], compared };
}
