export type Method = "flag" | "user" | "random";
/** FNV-1a with a final mix, so that similar names still land in unrelated buckets. */
export function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
/** A number from 0 to 99 that decides whether a user is inside the rollout. */
export function bucket(method: Method, flag: string, user: number, visit: number) {
  if (method === "flag") return hash(`${flag}:user-${user}`) % 100;
  if (method === "user") return hash(`user-${user}`) % 100;
  return hash(`${flag}:user-${user}:visit-${visit}`) % 100;
}
export const isOn = (method: Method, flag: string, user: number, visit: number, percent: number) => bucket(method, flag, user, visit) < percent;
export function rollout(method: Method, a: number, b: number, visit: number, users = 120) {
  const rows = Array.from({ length: users }, (_, u) => ({ a: isOn(method, "checkout", u, visit, a), b: isOn(method, "search", u, visit, b), flipped: visit > 0 && isOn(method, "checkout", u, visit, a) !== isOn(method, "checkout", u, visit - 1, a) }));
  const count = (f: (r: (typeof rows)[number]) => boolean) => rows.filter(f).length;
  return { rows, a: count((r) => r.a), b: count((r) => r.b), both: count((r) => r.a && r.b), flipped: count((r) => r.flipped) };
}
