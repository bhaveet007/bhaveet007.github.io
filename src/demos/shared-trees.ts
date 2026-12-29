export type Node = { id: number; keys: number[]; kids: Node[]; next: Node | null };
/** `max` is the most keys a node may hold. `made` counts nodes ever created and gives each a stable id. */
export type Tree = { root: Node; max: number; made: number; fresh: number[] };
export const empty = (max: number): Tree => ({ root: { id: 0, keys: [], kids: [], next: null }, max, made: 1, fresh: [] });
/** Which child to follow. A key equal to a separator lives on its right. */
const slot = (n: Node, key: number) => { const i = n.keys.findIndex((k) => key < k); return i < 0 ? n.keys.length : i; };

export function insert(old: Tree, key: number): Tree {
  const t: Tree = structuredClone(old); t.fresh = [];
  const node = (keys: number[], kids: Node[], next: Node | null): Node => { const id = t.made++; t.fresh.push(id); return { id, keys, kids, next }; };
  const add = (n: Node): { key: number; right: Node } | null => {
    const at = slot(n, key);
    if (!n.kids.length) { if (n.keys.includes(key)) return null; n.keys.splice(at, 0, key); }
    else { const up = add(n.kids[at]); if (up) { n.keys.splice(at, 0, up.key); n.kids.splice(at + 1, 0, up.right); } }
    if (n.keys.length <= t.max) return null;
    const mid = n.keys.length >> 1, sep = n.keys[mid];
    // A leaf copies its separator up, because leaves must keep every key. An inner node moves it up.
    const right = n.kids.length ? node(n.keys.slice(mid + 1), n.kids.splice(mid + 1), null) : node(n.keys.slice(mid), [], n.next);
    n.keys.length = mid; if (!n.kids.length) n.next = right;
    return { key: sep, right };
  };
  const up = add(t.root);
  if (up) t.root = node([up.key], [t.root, up.right], null);
  return t;
}
export function path(t: Tree, key: number): Node[] { const out = [t.root]; for (let n = t.root; n.kids.length; ) { n = n.kids[slot(n, key)]; out.push(n); } return out; }
export function levels(t: Tree): Node[][] { const out: Node[][] = []; for (let row = [t.root]; row.length; row = row.flatMap((n) => n.kids)) out.push(row); return out; }
/** Descends once, then follows the links between leaves. */
export function scan(t: Tree, from: number, to: number) { const keys: number[] = [], leaves: number[] = []; for (let n: Node | null = path(t, from).at(-1)!; n; n = n.next) { leaves.push(n.id); keys.push(...n.keys.filter((k) => k >= from && k <= to)); if (n.keys.some((k) => k >= to)) break; } return { keys, leaves }; }
