import { convert, format, type Currency, type Rate } from "./money.ts";
import { sha256 } from "./sha256.ts";

export type Side = "debit" | "credit";
export type AccountType = "asset" | "expense" | "liability" | "income" | "equity";
export type Account = { id: string; name: string; type: AccountType; currency: Currency; mayOverdraw: boolean };
/** The side that makes an account of this type go up. */
export const NORMAL: Record<AccountType, Side> = { asset: "debit", expense: "debit", liability: "credit", income: "credit", equity: "credit" };

export type Line = { account: string; side: Side; amount: number };
export type Kind = "transfer" | "batch" | "fx" | "hold" | "capture" | "void" | "expire" | "reversal";
type Key = { key: string; digest: string };
export type Entry = {
  seq: number; at: number; kind: Kind; note: string;
  /** The request (or requests, for a batch) this entry answers. Kept in the journal so a rebuild also restores idempotency. */
  keys: Key[];
  /** Money that moves, money set aside, and money no longer set aside. Each list balances by itself. */
  post: Line[]; hold: Line[]; release: Line[];
  ref: number | null; expiresAt: number | null; rate: Rate | null;
  prev: string; hash: string;
};
type Draft = Pick<Entry, "kind" | "note" | "keys"> & Partial<Pick<Entry, "post" | "hold" | "release" | "ref" | "expiresAt" | "rate">>;

export type Balance = { debit: number; credit: number; heldDebit: number; heldCredit: number; version: number };
export type Hold = { seq: number; lines: Line[]; expiresAt: number; status: "open" | "captured" | "voided" | "expired" };
/** Everything here can be thrown away and rebuilt from the journal. */
export type Derived = { balances: Map<string, Balance>; keys: Map<string, { digest: string; seq: number }>; holds: Map<number, Hold>; reversed: Map<number, number> };
export type Anchor = { seq: number; hash: string };
export type Transfer = { key: string; debit: string; credit: string; amount: number; note: string };
export type Ledger = Derived & { accounts: Account[]; journal: Entry[]; queue: Transfer[]; now: number; /** Stored apart from the journal, so rewriting the journal does not rewrite these. */ anchors: Anchor[] };

export type Refusal = "invalid" | "insufficient-funds" | "key-reused" | "conflict" | "hold-closed" | "not-reversible";
export type Result = { ok: true; state: Ledger; entry: Entry; replayed: boolean } | { ok: false; state: Ledger; code: Refusal; why: string };

export const GENESIS = "0".repeat(64);
export const ANCHOR_EVERY = 4;
const EMPTY: Balance = { debit: 0, credit: 0, heldDebit: 0, heldCredit: 0, version: 0 };
const blank = (): Derived => ({ balances: new Map(), keys: new Map(), holds: new Map(), reversed: new Map() });
export const open = (accounts: Account[]): Ledger => ({ ...blank(), accounts, journal: [], queue: [], now: 0, anchors: [] });
const refuse = (state: Ledger, code: Refusal, why: string): Result => ({ ok: false, state, code, why });

const packLines = (lines: Line[]) => lines.map((l) => [l.account, l.side, l.amount]);
/** Fields in a fixed order, because the same entry must always produce the same hash. */
export const hashOf = (e: Entry) => sha256(JSON.stringify([e.prev, e.seq, e.at, e.kind, e.note, e.keys.map((k) => [k.key, k.digest]), packLines(e.post), packLines(e.hold), packLines(e.release), e.ref, e.expiresAt, e.rate && [e.rate.from, e.rate.to, e.rate.price, e.rate.source, e.rate.at]]));

export const account = (s: Ledger, id: string) => s.accounts.find((a) => a.id === id);
export const balance = (d: Derived, id: string) => d.balances.get(id) ?? EMPTY;
/** Raw debit and credit totals turned into the three balances people ask for. */
export function balancesOf(a: Account, b: Balance) {
  const up = NORMAL[a.type] === "debit";
  const posted = up ? b.debit - b.credit : b.credit - b.debit;
  const out = up ? b.heldCredit : b.heldDebit, incoming = up ? b.heldDebit : b.heldCredit;
  // Money on its way in is not spendable yet. Money on its way out is already spoken for.
  return { posted, pending: posted + incoming - out, available: posted - out };
}

/** The only code that changes balances. Live posting and rebuilding both use it, so they cannot disagree. */
export function applyEntry(d: Derived, e: Entry): Derived {
  const balances = new Map(d.balances), keys = new Map(d.keys), holds = new Map(d.holds), reversed = new Map(d.reversed), touched = new Set<string>();
  const add = (lines: Line[], debit: "debit" | "heldDebit", credit: "credit" | "heldCredit", sign: number) => {
    for (const l of lines) {
      const b = { ...(balances.get(l.account) ?? EMPTY) };
      b[l.side === "debit" ? debit : credit] += sign * l.amount;
      balances.set(l.account, b); touched.add(l.account);
    }
  };
  add(e.post, "debit", "credit", 1); add(e.hold, "heldDebit", "heldCredit", 1); add(e.release, "heldDebit", "heldCredit", -1);
  for (const id of touched) balances.set(id, { ...balances.get(id)!, version: balances.get(id)!.version + 1 });
  for (const k of e.keys) keys.set(k.key, { digest: k.digest, seq: e.seq });
  if (e.kind === "hold") holds.set(e.seq, { seq: e.seq, lines: e.hold, expiresAt: e.expiresAt!, status: "open" });
  const closed = e.kind === "capture" ? "captured" : e.kind === "void" ? "voided" : e.kind === "expire" ? "expired" : null;
  if (closed && e.ref !== null) holds.set(e.ref, { ...holds.get(e.ref)!, status: closed });
  if (e.kind === "reversal" && e.ref !== null) reversed.set(e.ref, e.seq);
  return { balances, keys, holds, reversed };
}

function problemWith(s: Ledger, lines: Line[]): string | null {
  const net = new Map<Currency, number>();
  for (const l of lines) {
    const a = account(s, l.account);
    if (!a) return `There is no account called ${l.account}.`;
    if (!Number.isSafeInteger(l.amount) || l.amount <= 0) return "Amounts must be whole minor units above zero.";
    net.set(a.currency, (net.get(a.currency) ?? 0) + (l.side === "debit" ? l.amount : -l.amount));
  }
  for (const [currency, n] of net) if (n !== 0) return `Debits and credits in ${currency} differ by ${format(Math.abs(n), currency)}.`;
  return null;
}

function commit(s: Ledger, draft: Draft): Result {
  const { post = [], hold = [], release = [], ref = null, expiresAt = null, rate = null } = draft;
  const problem = post.length + hold.length + release.length === 0 ? "An entry needs at least one line." : problemWith(s, post) ?? problemWith(s, hold) ?? problemWith(s, release);
  if (problem) return refuse(s, "invalid", problem);
  const entry: Entry = { seq: s.journal.length + 1, at: s.now, kind: draft.kind, note: draft.note, keys: draft.keys, post, hold, release, ref, expiresAt, rate, prev: s.journal.at(-1)?.hash ?? GENESIS, hash: "" };
  entry.hash = hashOf(entry);
  const next = applyEntry(s, entry);
  for (const id of new Set([...post, ...hold].map((l) => l.account))) {
    const a = account(s, id)!, before = balancesOf(a, balance(s, id)).available, after = balancesOf(a, balance(next, id)).available;
    if (!a.mayOverdraw && after < 0 && after < before) return refuse(s, "insufficient-funds", `${a.name} has ${format(before, a.currency)} available and needs ${format(before - after, a.currency)}.`);
  }
  const anchors = entry.seq % ANCHOR_EVERY === 0 ? [...s.anchors, { seq: entry.seq, hash: entry.hash }] : s.anchors;
  return { ok: true, state: { ...s, ...next, journal: [...s.journal, entry], anchors }, entry, replayed: false };
}

const digestOf = (body: unknown[]) => sha256(JSON.stringify(body));
/** Runs `write` at most once per key. A repeat gets the first answer, and a key reused for something else is refused. */
function once(s: Ledger, key: string, body: unknown[], write: (keys: Key[]) => Result): Result {
  const digest = digestOf(body), seen = s.keys.get(key);
  if (!seen) return write([{ key, digest }]);
  if (seen.digest !== digest) return refuse(s, "key-reused", `Key ${key} was already used for a different request (entry ${seen.seq}).`);
  return { ok: true, state: s, entry: s.journal[seen.seq - 1], replayed: true };
}

const pair = (t: Pick<Transfer, "debit" | "credit" | "amount">): Line[] => [{ account: t.debit, side: "debit", amount: t.amount }, { account: t.credit, side: "credit", amount: t.amount }];
const transferBody = (t: Transfer) => ["transfer", t.debit, t.credit, t.amount];
export type Expected = Record<string, number>;
/** `expected` holds the account versions the caller based its decision on. If any has moved, the caller must read again. */
export const transfer = (s: Ledger, t: Transfer, expected: Expected = {}): Result => once(s, t.key, transferBody(t), (keys) => {
  const moved = Object.keys(expected).find((id) => balance(s, id).version !== expected[id]);
  if (moved) return refuse(s, "conflict", `${account(s, moved)?.name} changed since it was read.`);
  return commit(s, { kind: "transfer", note: t.note, keys, post: pair(t) });
});

/** Any balanced set of lines, for example a sale split between a merchant and a fee. */
export const postLines = (s: Ledger, r: { key: string; lines: Line[]; note: string }) => once(s, r.key, ["lines", packLines(r.lines)], (keys) => commit(s, { kind: "transfer", note: r.note, keys, post: r.lines }));

export const hold = (s: Ledger, t: Transfer, seconds: number) => once(s, t.key, ["hold", t.debit, t.credit, t.amount, seconds], (keys) => commit(s, { kind: "hold", note: t.note, keys, hold: pair(t), expiresAt: s.now + seconds }));

function openHold(s: Ledger, seq: number): Hold | string {
  const h = s.holds.get(seq);
  if (!h) return `Entry ${seq} is not a hold.`;
  if (h.status !== "open") return `Hold ${seq} is already ${h.status}.`;
  // The deadline counts even if the sweep has not reached this hold yet.
  return s.now >= h.expiresAt ? `Hold ${seq} has passed its deadline.` : h;
}
/** Posts all or part of a hold. Whatever is not captured is released in the same entry. */
export const capture = (s: Ledger, r: { key: string; hold: number; amount?: number }) => once(s, r.key, ["capture", r.hold, r.amount ?? null], (keys) => {
  const h = openHold(s, r.hold);
  if (typeof h === "string") return refuse(s, "hold-closed", h);
  const amount = r.amount ?? h.lines[0].amount;
  if (amount > h.lines[0].amount) return refuse(s, "invalid", "A capture cannot be larger than its hold.");
  return commit(s, { kind: "capture", note: `Capture hold ${h.seq}`, keys, ref: h.seq, release: h.lines, post: h.lines.map((l) => ({ ...l, amount })) });
});
export const voidHold = (s: Ledger, r: { key: string; hold: number }) => once(s, r.key, ["void", r.hold], (keys) => {
  const h = openHold(s, r.hold);
  return typeof h === "string" ? refuse(s, "hold-closed", h) : commit(s, { kind: "void", note: `Void hold ${h.seq}`, keys, ref: h.seq, release: h.lines });
});
/** Moves the clock forward and releases every hold whose deadline has passed. */
export function advance(s: Ledger, seconds: number): Ledger {
  let next: Ledger = { ...s, now: s.now + seconds };
  for (const h of s.holds.values()) {
    if (h.status !== "open" || next.now < h.expiresAt) continue;
    const key = `expire-${h.seq}`;
    next = once(next, key, ["expire", h.seq], (keys) => commit(next, { kind: "expire", note: `Hold ${h.seq} expired`, keys, ref: h.seq, release: h.lines })).state;
  }
  return next;
}

export const fxAccounts = (c: Currency) => ({ position: `fx-${c}`, rounding: `round-${c}` });
/** Each currency balances by itself, joined through that currency's FX position account. The rounding residue gets its own line. */
export const exchange = (s: Ledger, t: Transfer, rate: Rate) => once(s, t.key, ["fx", t.debit, t.credit, t.amount, rate.price, rate.at], (keys) => {
  if (account(s, t.debit)?.currency !== rate.from || account(s, t.credit)?.currency !== rate.to) return refuse(s, "invalid", "The rate does not match the currencies of these accounts.");
  if (!Number.isSafeInteger(t.amount) || t.amount <= 0) return refuse(s, "invalid", "Amounts must be whole minor units above zero.");
  const { received, cost, residue } = convert(t.amount, rate), from = fxAccounts(rate.from), to = fxAccounts(rate.to);
  const post: Line[] = [
    { account: t.debit, side: "debit", amount: t.amount },
    { account: from.position, side: "credit", amount: cost },
    { account: to.position, side: "debit", amount: received },
    { account: t.credit, side: "credit", amount: received },
  ];
  if (residue) post.push({ account: from.rounding, side: "credit", amount: residue });
  return commit(s, { kind: "fx", note: t.note, keys, post, rate });
});

/** Undoes an entry by posting its mirror image. The original stays exactly as it was. */
export const reverse = (s: Ledger, r: { key: string; seq: number; why: string }) => once(s, r.key, ["reverse", r.seq], (keys) => {
  const e = s.journal[r.seq - 1];
  if (!e || !e.post.length) return refuse(s, "not-reversible", `Entry ${r.seq} moved no money, so there is nothing to reverse.`);
  if (e.kind === "reversal") return refuse(s, "not-reversible", "A reversal is not reversed. Post the transfer again instead.");
  const by = s.reversed.get(r.seq);
  if (by) return refuse(s, "not-reversible", `Entry ${r.seq} was already reversed by entry ${by}.`);
  return commit(s, { kind: "reversal", note: r.why, keys, ref: r.seq, post: e.post.map((l) => ({ ...l, side: l.side === "debit" ? "credit" : "debit" })) });
});

/** Holds a transfer back so that many can share one write to a busy account. Not durable until `flush`. */
export function enqueue(s: Ledger, t: Transfer): Ledger {
  const known = s.keys.has(t.key) || s.queue.some((q) => q.key === t.key);
  return known ? s : { ...s, queue: [...s.queue, t] };
}
export type Flushed = { state: Ledger; entry: Entry | null; accepted: number; refused: { key: string; why: string }[] };
/** One entry for the whole queue. A transfer that cannot be paid is left out and does not sink the others. */
export function flush(s: Ledger): Flushed {
  const refused: Flushed["refused"] = [], taken: Transfer[] = [];
  let trial: Ledger = { ...s, queue: [] };
  for (const t of s.queue) {
    const r = transfer(trial, t);
    if (r.ok) { trial = r.state; if (!r.replayed) taken.push(t); } else refused.push({ key: t.key, why: r.why });
  }
  if (!taken.length) return { state: { ...s, queue: [] }, entry: null, accepted: 0, refused };
  const sums = new Map<string, Line>();
  for (const l of taken.flatMap(pair)) { const id = `${l.account}/${l.side}`; sums.set(id, { ...l, amount: (sums.get(id)?.amount ?? 0) + l.amount }); }
  const done = commit({ ...s, queue: [] }, { kind: "batch", note: `Batch of ${taken.length} transfers`, keys: taken.map((t) => ({ key: t.key, digest: digestOf(transferBody(t)) })), post: [...sums.values()] });
  // Netting could only fail here if a transfer relied on money arriving later in the same batch, and the trial run rules that out.
  if (!done.ok) throw new Error(done.why);
  return { state: done.state, entry: done.entry, accepted: taken.length, refused };
}

/** A crash loses everything held in memory. The journal and the anchors are on disk. */
export const crash = (s: Ledger): Ledger => ({ ...s, ...blank(), queue: [] });
export const rebuild = (s: Ledger, upTo = s.journal.length): Ledger => ({ ...s, ...s.journal.slice(0, upTo).reduce(applyEntry, blank()) });

export type Trial = { currency: Currency; debit: number; credit: number; held: number; balanced: boolean };
/** Every debit has a matching credit, so the two columns must be equal in each currency, always. */
export function trialBalance(s: Ledger): Trial[] {
  return [...new Set(s.accounts.map((a) => a.currency))].map((currency) => {
    const sum = { debit: 0, credit: 0, heldDebit: 0, heldCredit: 0 };
    for (const a of s.accounts) if (a.currency === currency) for (const k of ["debit", "credit", "heldDebit", "heldCredit"] as const) sum[k] += balance(s, a.id)[k];
    return { currency, debit: sum.debit, credit: sum.credit, held: sum.heldDebit, balanced: sum.debit === sum.credit && sum.heldDebit === sum.heldCredit };
  });
}

export type Damage = { from: number; to: number; why: string };
/** Finds the first place where the journal stops matching its own hashes, or the anchors kept outside it. */
export function verifyChain(journal: Entry[], anchors: Anchor[]): Damage | null {
  let prev = GENESIS;
  for (const [i, e] of journal.entries()) {
    const seq = i + 1;
    if (e.seq !== seq) return { from: seq, to: seq, why: `Entry ${seq} is missing.` };
    if (e.prev !== prev) return { from: seq - 1, to: seq - 1, why: `Entry ${seq} remembers a different hash for entry ${seq - 1}, so entry ${seq - 1} was replaced.` };
    if (hashOf(e) !== e.hash) return { from: seq, to: seq, why: `Entry ${seq} no longer matches its own hash, so its contents were edited.` };
    prev = e.hash;
  }
  let good = 0;
  for (const a of anchors) {
    if (journal[a.seq - 1]?.hash !== a.hash) return { from: good + 1, to: a.seq, why: `The chain is consistent, but its hash at entry ${a.seq} differs from the copy kept outside the journal.` };
    good = a.seq;
  }
  return null;
}
export type Audit = { chain: Damage | null; trial: Trial[]; drift: string[] };
/** Three independent checks: the hash chain, the trial balance, and stored balances against a fresh rebuild. */
export function audit(s: Ledger): Audit {
  const fresh = rebuild(s), fields = ["debit", "credit", "heldDebit", "heldCredit"] as const;
  const drift = s.accounts.filter((a) => fields.some((k) => balance(s, a.id)[k] !== balance(fresh, a.id)[k])).map((a) => a.id);
  return { chain: verifyChain(s.journal, s.anchors), trial: trialBalance(fresh), drift };
}

export type Tampering = "edit" | "rehash" | "rewrite";
/** Damages the stored journal the way someone with disk access could. Both sides change, so the trial balance alone would not notice. */
export function tamper(s: Ledger, seq: number, how: Tampering): Ledger {
  const journal = s.journal.map((e) => ({ ...e })), target = journal[seq - 1];
  const bigger = (lines: Line[]) => lines.map((l) => ({ ...l, amount: l.amount * 10 }));
  Object.assign(target, { post: bigger(target.post), hold: bigger(target.hold), release: bigger(target.release) });
  if (how !== "edit") target.hash = hashOf(target);
  if (how === "rewrite") for (let i = seq; i < journal.length; i++) { journal[i].prev = journal[i - 1].hash; journal[i].hash = hashOf(journal[i]); }
  return { ...s, journal };
}
