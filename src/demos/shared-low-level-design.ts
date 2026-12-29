/** The bottom layer is the real data. Each open transaction adds a layer that holds only its own changes; null marks a delete. */
export type Layer = Record<string, string | null>;
export type Store = Layer[];
const top = (s: Store) => s.length - 1;
const change = (s: Store, key: string, value: string | null): Store => s.with(top(s), { ...s[top(s)], [key]: value });
export function get(s: Store, key: string): string | null { for (let i = top(s); i >= 0; i--) if (Object.hasOwn(s[i], key)) return s[i][key]; return null; }
export const set = change;
/** A delete inside a transaction must hide the older value below, so it is stored and not simply left out. */
export const remove = (s: Store, key: string): Store => (s.length > 1 ? change(s, key, null) : [Object.fromEntries(Object.entries(s[0]).filter(([k]) => k !== key))]);
export const begin = (s: Store): Store => [...s, {}];
export const rollback = (s: Store): Store => (s.length > 1 ? s.slice(0, -1) : s);
export function commit(s: Store): Store {
  if (s.length < 2) return s;
  const merged = { ...s[top(s) - 1], ...s[top(s)] }, below = s.slice(0, -2);
  // At the bottom there is nothing left to hide, so the delete markers can go.
  return [...below, below.length ? merged : Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== null))];
}
export const view = (s: Store) => [...new Set(s.flatMap((l) => Object.keys(l)))].sort().map((k) => [k, get(s, k)] as const).filter((e): e is readonly [string, string] => e[1] !== null);
