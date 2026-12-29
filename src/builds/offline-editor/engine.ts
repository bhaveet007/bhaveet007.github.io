// Devices that edit one document, and the unreliable network between them.
// The world is changed in place. The same seed and calls always give the same run.
import { applyOp, blank, cloneDoc, compareStamps, compareTrees, createDoc, difference, graphemes, has, isDead, keyOf, merkle, parse, placeAfter, purge, removable, ROOT, visible, walk, type Body, type Doc, type Key, type Op, type Site, type Stamp, type Vector } from "./doc.ts";
export { graphemes, keyOf, parse, textOf, visible, walk, type Key, type Op, type Site } from "./doc.ts";

/** One step of a person's undo history. Undoing never touches anyone else's changes. */
type Step = { type: "inserted"; keys: Key[]; at: number } | { type: "deleted"; op: Key; keys: Key[] } | { type: "titled"; from: string; to: string };
type Redo = Step | { type: "un-inserted"; op: Key; keys: Key[] };
/** What another device has told us: the changes it holds, and the deletions it promises never to refer to again. */
type Peer = { has: Vector; confirmed: Vector };
/** The rival for comparison: one saved copy of the whole text, where the later save replaces the earlier one. */
export type Saved = { chars: { key: Key; text: string }[]; stamp: Stamp };
export type Device = {
  site: Site; online: boolean; /** How wrong this device's clock is, in ms. */ skew: number; clock: Stamp;
  doc: Doc; log: Op[]; has: Vector; pending: Op[]; heads: Key[]; peers: Record<Site, Peer>; confirmed: Vector;
  /** The document as it was when old changes were last cleared, used to rebuild from the log. */ base: { doc: Doc; has: Vector };
  undo: Step[]; redo: Redo[]; saved: Saved; cleaning: boolean; removed: number; folded: number; helloAt: number;
};
type Message = { from: Site; to: Site; sentAt: number; at: number; n: number; has: Vector; confirmed: Vector; tree: string[][] | null; ops: Op[]; saved: Saved; ask: boolean };
export type World = {
  now: number; seed: number; n: number; devices: Device[]; net: Message[]; loss: number; duplicate: number;
  log: { t: number; site: Site; text: string; tone: "good" | "bad" | "plain" }[]; sent: number; lost: number; repeated: number; opsSent: number;
};
export const HELLO_MS = 600, UNDO_STEPS = 100;

export function createWorld(sites: Site[], seed = 1, options: { loss?: number; duplicate?: number; skew?: number[] } = {}): World {
  const stamp = { wall: 0, count: 0, site: "" };
  return {
    now: 0, seed, n: 0, net: [], loss: options.loss ?? 0, duplicate: options.duplicate ?? 0, log: [], sent: 0, lost: 0, repeated: 0, opsSent: 0,
    devices: sites.map((site, i) => ({
      site, online: true, skew: options.skew?.[i] ?? 0, clock: { ...stamp, site }, doc: createDoc(), log: [], has: {}, pending: [], heads: [], confirmed: {},
      peers: Object.fromEntries(sites.filter((s) => s !== site).map((s) => [s, { has: {}, confirmed: {} }])), base: { doc: createDoc(), has: {} },
      undo: [], redo: [], saved: { chars: [], stamp }, cleaning: false, removed: 0, folded: 0, helloAt: 100 * i,
    })),
  };
}
export const deviceOf = (w: World, site: Site) => w.devices.find((d) => d.site === site)!;
function random(w: World) { let t = (w.seed = (w.seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
function say(w: World, site: Site, text: string, tone: "good" | "bad" | "plain" = "plain") { w.log.push({ t: w.now, site, text, tone }); if (w.log.length > 60) w.log.shift(); }

// ---- Hybrid logical clock ------------------------------------------------------------------------------------------
/** Close to the wall clock, but never behind anything this device has already seen, even if its own clock is wrong. */
function tickClock(w: World, d: Device, seen?: Stamp): Stamp {
  const wall = w.now + d.skew, c = d.clock, high = Math.max(wall, c.wall, seen?.wall ?? 0);
  const count = high === c.wall && high === seen?.wall ? Math.max(c.count, seen.count) + 1 : high === c.wall ? c.count + 1 : high === seen?.wall ? seen.count + 1 : 0;
  return (d.clock = { wall: high, count, site: d.site });
}

// ---- Making changes ------------------------------------------------------------------------------------------------
function make(w: World, d: Device, body: Body): Op {
  const op: Op = { site: d.site, seq: (d.has[d.site] ?? 0) + 1, parents: d.heads, stamp: tickClock(w, d), ...body };
  accept(d, op);
  return op;
}
function accept(d: Device, o: Op) {
  applyOp(d.doc, o);
  d.log.push(o);
  d.has[o.site] = o.seq;
  d.heads = [...d.heads.filter((k) => !o.parents.includes(k)), keyOf(o)];
}
/** Runs a local edit, keeps the save-the-whole-file copy in step with it, and sends the new changes out. */
function local<T>(w: World, d: Device, edit: () => T): T {
  const before = visible(d.doc), first = d.log.length, result = edit(), after = visible(d.doc);
  const was = new Set(before.map((n) => n.key)), is = new Set(after.map((n) => n.key));
  const chars = d.saved.chars.filter((c) => is.has(c.key) || !was.has(c.key)), held = new Set(chars.map((c) => c.key));
  let changed = chars.length !== d.saved.chars.length;
  after.forEach((n, i) => {
    if (was.has(n.key) || held.has(n.key)) return;
    let j = i - 1;
    while (j >= 0 && !held.has(after[j].key)) j--;
    chars.splice(j < 0 ? 0 : chars.findIndex((c) => c.key === after[j].key) + 1, 0, { key: n.key, text: n.text });
    held.add(n.key); changed = true;
  });
  const ops = d.log.slice(first);
  if (changed) d.saved = { chars, stamp: ops.at(-1)!.stamp };
  if (ops.length) for (const p of w.devices) if (p !== d) send(w, d, p.site, ops, false);
  return result;
}
const remember = (d: Device, s: Step) => { d.undo.push(s); if (d.undo.length > UNDO_STEPS) d.undo.shift(); d.redo = []; };

/** Makes the text of one device read `now`, as the smallest replacement. This is what a text field calls on input. */
export function setText(w: World, site: Site, now: string) {
  const d = deviceOf(w, site), old = visible(d.doc), diff = difference(old.map((n) => n.text), now);
  replace(w, site, diff.from, diff.remove, diff.insert);
}
export function replace(w: World, site: Site, from: number, remove: number, insert: string) {
  const d = deviceOf(w, site), old = visible(d.doc), gone = old.slice(from, from + remove).map((n) => n.key), chars = graphemes(insert);
  if (!gone.length && !chars.length) return;
  local(w, d, () => {
    if (gone.length) remember(d, { type: "deleted", op: keyOf(make(w, d, { type: "delete", targets: gone })), keys: gone });
    const keys: Key[] = [], skip = settled(d);
    let after = from > 0 ? old[from - 1].key : ROOT;
    // Only the first character needs a search. Each later one simply follows the one before it.
    chars.forEach((text, i) => { after = keyOf(make(w, d, { type: "insert", ...(i ? { parent: after, side: "R" as const } : placeAfter(d.doc, after, (n) => skip.has(n.key))), text })); keys.push(after); });
    const last = d.undo.at(-1);
    // Typing is undone a word at a time, so a run continues until a space, a pause or a jump elsewhere.
    if (keys.length && last?.type === "inserted" && !gone.length && w.now - last.at < 1500 && from > 0 && last.keys.at(-1) === old[from - 1].key && !/\s$/.test(old[from - 1].text)) { last.keys.push(...keys); last.at = w.now; d.redo = []; }
    else if (keys.length) remember(d, { type: "inserted", keys, at: w.now });
  });
}
export function setTitle(w: World, site: Site, value: string) {
  const d = deviceOf(w, site), from = d.doc.title.value;
  if (value === from) return;
  const last = d.undo.at(-1);
  local(w, d, () => make(w, d, { type: "title", value }));
  if (last?.type === "titled" && last.to === from) { last.to = value; d.redo = []; } else remember(d, { type: "titled", from, to: value });
}
const alive = (d: Device, keys: Key[]) => keys.filter((k) => { const n = d.doc.nodes.get(k); return n && !isDead(d.doc, n); });
export function undo(w: World, site: Site): boolean {
  const d = deviceOf(w, site), s = d.undo.pop();
  if (!s) return false;
  local(w, d, () => {
    if (s.type === "deleted") { make(w, d, { type: "restore", target: s.op }); d.redo.push(s); }
    else if (s.type === "titled") { if (d.doc.title.value === s.to) make(w, d, { type: "title", value: s.from }); d.redo.push(s); }
    else { const keys = alive(d, s.keys); if (keys.length) d.redo.push({ type: "un-inserted", op: keyOf(make(w, d, { type: "delete", targets: keys })), keys: s.keys }); }
  });
  return true;
}
export function redo(w: World, site: Site): boolean {
  const d = deviceOf(w, site), s = d.redo.pop();
  if (!s) return false;
  local(w, d, () => {
    if (s.type === "un-inserted") { make(w, d, { type: "restore", target: s.op }); d.undo.push({ type: "inserted", keys: s.keys, at: -Infinity }); }
    else if (s.type === "titled") { if (d.doc.title.value === s.from) make(w, d, { type: "title", value: s.to }); d.undo.push(s); }
    else if (s.type === "deleted") { const keys = alive(d, s.keys); if (keys.length) d.undo.push({ type: "deleted", op: keyOf(make(w, d, { type: "delete", targets: keys })), keys: s.keys }); }
  });
  return true;
}

// ---- Sync ----------------------------------------------------------------------------------------------------------
export function setOnline(w: World, site: Site, online: boolean) {
  const d = deviceOf(w, site);
  if (d.online === online) return;
  d.online = online; d.helloAt = w.now;
  // Whatever was in the air to or from a device that drops off is lost.
  if (!online) w.net = w.net.filter((m) => m.from !== site && m.to !== site);
  say(w, site, online ? "came back online" : "went offline");
}
function send(w: World, d: Device, to: Site, ops: Op[], ask: boolean) {
  if (!d.online || !deviceOf(w, to).online) return;
  const m = { from: d.site, to, sentAt: w.now, has: { ...d.has }, confirmed: { ...d.confirmed }, tree: d.pending.length ? null : merkle(d.doc), ops, saved: d.saved, ask };
  w.sent++; w.opsSent += ops.length;
  const copies = random(w) < w.loss ? 0 : random(w) < w.duplicate ? 2 : 1;
  if (!copies) w.lost++;
  if (copies === 2) w.repeated++;
  // Each copy takes its own time, so messages overtake each other.
  for (let i = 0; i < copies; i++) w.net.push({ ...m, n: w.n++, at: w.now + 60 + random(w) * 340 });
}
/** Moves time forward, delivering whatever is due. */
export function advance(w: World, ms: number) {
  const end = w.now + ms;
  for (;;) {
    let next = end, m: Message | null = null, d: Device | null = null;
    for (const x of w.net) if (x.at <= next && (x.at < next || !m || x.n < m.n)) { next = x.at; m = x; }
    for (const x of w.devices) if (x.online && x.helloAt < next) { next = x.helloAt; d = x; m = null; }
    w.now = Math.max(w.now, next);
    if (d) { d.helloAt = w.now + HELLO_MS; for (const p of w.devices) if (p !== d) send(w, d, p.site, [], true); }
    else if (m) { w.net.splice(w.net.indexOf(m), 1); receive(w, deviceOf(w, m.to), m); }
    else return;
  }
}
const sites = (a: Vector, b: Vector) => [...new Set([...Object.keys(a), ...Object.keys(b)])];
const covers = (a: Vector, b: Vector) => Object.keys(b).every((s) => (a[s] ?? 0) >= b[s]);
const raise = (a: Vector, b: Vector) => { for (const s in b) a[s] = Math.max(a[s] ?? 0, b[s]); };
const lowest = (vs: Vector[]): Vector => Object.fromEntries(vs.reduce<Site[]>((all, v) => sites(Object.fromEntries(all.map((s) => [s, 0])), v), []).map((s) => [s, Math.min(...vs.map((v) => v[s] ?? 0))]));

function receive(w: World, d: Device, m: Message) {
  const had = d.log.length;
  for (const o of m.ops) if (!has(d.has, keyOf(o)) && !d.pending.some((p) => keyOf(p) === keyOf(o))) d.pending.push(o);
  settle(w, d);
  if (d.log.length > had + 1) say(w, d.site, `merged ${d.log.length - had} changes from ${m.from}`, "good");
  if (compareStamps(m.saved.stamp, d.saved.stamp) > 0) d.saved = m.saved;
  const peer = d.peers[m.from];
  raise(peer.has, m.has);
  // A promise counts only once we hold everything its author wrote before making it.
  if ((d.has[m.from] ?? 0) >= (m.has[m.from] ?? 0)) raise(peer.confirmed, m.confirmed);
  confirm(d);
  if (d.cleaning) collect(d);
  if (!m.ask) return;
  const missing = d.log.filter((o) => !has(m.has, keyOf(o)));
  // Send only what the other side lacks. If it is ahead of us, answering with our own vector asks for the rest.
  if (missing.length || !covers(d.has, m.has)) send(w, d, m.from, missing, !covers(d.has, m.has));
  else if (m.tree && !d.pending.length) check(w, d, m.from, m.tree);
}
/** Applies waiting changes once everything their author had seen is here. */
function settle(w: World, d: Device) {
  for (let moved = true; moved; ) {
    moved = false;
    d.pending = d.pending.filter((o) => {
      if (has(d.has, keyOf(o))) return false;
      if ((d.has[o.site] ?? 0) !== o.seq - 1 || !o.parents.every((k) => has(d.has, k))) return true;
      accept(d, o); tickClock(w, d, o.stamp); moved = true;
      return false;
    });
  }
}

// ---- Checking for silent differences -------------------------------------------------------------------------------
/** Two devices with the same changes must show the same text. If not, one has a damaged copy and rebuilds it. */
function check(w: World, d: Device, from: Site, theirs: string[][]) {
  const mine = merkle(d.doc);
  if (mine[0][0] === theirs[0][0]) return;
  const { leaves, compared } = compareTrees(mine, theirs), good = rebuild(d);
  if (merkle(good)[0][0] === mine[0][0]) return; // Our copy matches our own log, so the damage is on the other side.
  d.doc = good;
  say(w, d.site, `found damage by comparing ${compared} hashes with ${from}, in ${leaves.length} block${leaves.length === 1 ? "" : "s"}, and rebuilt the text`, "bad");
}
function rebuild(d: Device): Doc {
  const doc = cloneDoc(d.base.doc);
  for (const o of d.log) if (!has(d.base.has, keyOf(o))) applyOp(doc, o);
  return doc;
}
/** Stands in for a bug or a bad disk: one character in memory changes and no change is recorded. */
export function damage(w: World, site: Site) {
  const d = deviceOf(w, site), xs = visible(d.doc), n = xs[Math.floor(xs.length * 0.6)];
  if (!n) return;
  d.doc.nodes.set(n.key, { ...n, text: n.text === "#" ? "%" : "#" });
  say(w, site, "had one character damaged in memory", "bad");
}

// ---- Clearing deleted text -----------------------------------------------------------------------------------------
/** What everyone is known to hold, held back by anything this person could still undo. */
function confirm(d: Device) {
  const all = lowest([d.has, ...Object.values(d.peers).map((p) => p.has)]);
  const own = [...d.undo, ...d.redo].flatMap((s) => ("op" in s ? [parse(s.op).seq - 1] : []));
  if (d.site in all) all[d.site] = Math.min(all[d.site], ...own);
  raise(d.confirmed, all);
}
/** Tombstones this device has promised not to attach anything to. */
const settled = (d: Device) => removable(d.doc, d.confirmed);
/** A tombstone goes only when every device has promised never to refer to it. Until then a late change could need it. */
function collect(d: Device) {
  const agreed = lowest([d.confirmed, ...Object.values(d.peers).map((p) => p.confirmed)]), gone = removable(d.doc, agreed);
  const blanked = blank(d.doc, agreed);
  if (gone.size) { purge(d.doc, gone); d.removed += gone.size; }
  const old = lowest([d.has, ...Object.values(d.peers).map((p) => p.has)]), kept = d.log.filter((o) => !has(old, keyOf(o)));
  if (!gone.size && !blanked && kept.length === d.log.length) return;
  d.folded += d.log.length - kept.length;
  d.log = kept;
  d.base = { doc: cloneDoc(d.doc), has: { ...d.has } };
}
/** Forgets the undo history, which is what keeps recent deletions, and removes tombstones as devices agree. */
export function cleanUp(w: World, site: Site) { const d = deviceOf(w, site); d.undo = []; d.redo = []; d.cleaning = true; confirm(d); collect(d); }
export const tombstones = (d: Device) => d.doc.nodes.size - 1 - visible(d.doc).length;

// ---- Questions the interface asks ----------------------------------------------------------------------------------
/** This device's own changes that some other device is not yet known to have. */
export const unshared = (d: Device) => d.log.filter((o) => o.site === d.site && Object.values(d.peers).some((p) => !has(p.has, keyOf(o)))).length;
/** Changes grouped for drawing: a run of the same kind by one person, with nothing merged in between, is one step. */
export type Change = { id: Key; site: Site; type: Op["type"]; ops: Op[]; column: number; from: Key[]; label: string };
export function history(w: World): Change[] {
  const ops = new Map<Key, Op>(), group = new Map<Key, Change>(), out: Change[] = [];
  for (const d of w.devices) for (const o of d.log) ops.set(keyOf(o), o);
  // A run also ends where someone else built on it, so that what they had seen is drawn truthfully.
  const seen = new Set([...ops.values()].flatMap((o) => o.parents.filter((p) => parse(p).site !== o.site)));
  // Hybrid clock order never puts a change before one it depends on.
  for (const o of [...ops.values()].sort((a, b) => compareStamps(a.stamp, b.stamp))) {
    const before = o.parents.length === 1 ? group.get(o.parents[0]) : undefined;
    if (before && before.site === o.site && before.type === o.type && keyOf(before.ops.at(-1)!) === o.parents[0] && !seen.has(o.parents[0]) && (o.type !== "insert" || o.parent === o.parents[0])) { before.ops.push(o); group.set(keyOf(o), before); continue; }
    const from = [...new Set(o.parents.flatMap((p) => group.get(p) ?? []))];
    const c: Change = { id: keyOf(o), site: o.site, type: o.type, ops: [o], from: from.map((g) => g.id), column: from.length ? Math.max(...from.map((g) => g.column)) + 1 : 0, label: "" };
    out.push(c); group.set(keyOf(o), c);
  }
  for (const c of out) c.label = c.ops.map((o) => (o.type === "insert" ? o.text : "")).join("").trim() || (c.type === "delete" ? `removed ${c.ops.reduce((n, o) => n + (o.type === "delete" ? o.targets.length : 0), 0)}` : c.type === "restore" ? "undid a removal" : c.type === "title" ? "title" : "space");
  return out;
}
export const holds = (d: Device, c: Change) => has(d.has, keyOf(c.ops.at(-1)!));
export const converged = (w: World) => { const [a, ...rest] = w.devices.map((d) => merkle(d.doc)[0][0]); return rest.every((h) => h === a) && w.devices.every((d) => !d.pending.length && covers(d.has, w.devices[0].has) && covers(w.devices[0].has, d.has)); };
/** Text that nobody deleted but that is missing from the saved-file copy. */
export const lostFrom = (d: Device) => { const kept = new Set(d.saved.chars.map((c) => c.key)); return visible(d.doc).filter((n) => !kept.has(n.key)); };
