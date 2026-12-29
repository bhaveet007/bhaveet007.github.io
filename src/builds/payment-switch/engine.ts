import { charge, fateOf, FINAL_AFTER, genuine, provider, refundCharge, roll, sign, type Provider, type Webhook } from "./providers.ts";

export type State = "created" | "processing" | "unknown" | "review" | "succeeded" | "failed" | "refunding" | "refunded";
/** Every move a payment may make. Anything else is refused, whichever message asked for it. */
export const LEGAL: Record<State, State[]> = {
  created: ["processing", "failed"],
  processing: ["succeeded", "failed", "unknown"],
  unknown: ["succeeded", "failed", "processing", "review"],
  review: ["succeeded", "failed", "processing"],
  succeeded: ["refunding"], refunding: ["refunded"], failed: [], refunded: [],
};
export type ErrorClass = "declined" | "busy" | "unreachable" | "timeout" | "never arrived";
/** What to do about each kind of failure. The dangerous one is a timeout, because it is not a failure at all. */
export const POLICY: Record<ErrorClass, "stop" | "retry" | "switch provider" | "ask first"> = { declined: "stop", busy: "retry", unreachable: "switch provider", timeout: "ask first", "never arrived": "switch provider" };
export type Via = "reply" | "webhook" | "enquiry" | "file";
export type Attempt = { n: number; /** Which run of the process holds the connection. After a restart nobody is listening for the reply. */ run: number; key: string; provider: string; sentAt: number; state: "sent" | "unknown" | "succeeded" | "failed"; error: ErrorClass | null; settledAt: number | null; via: Via | null };
export type Note = { at: number; text: string; tone: "" | "good" | "warn" | "bad" };
export type Payment = {
  id: string; amount: number; createdAt: number; state: State; attempts: Attempt[]; log: Note[];
  /** Only the newest timer counts. Older ones carry a stale token and are ignored, so nothing runs twice. */
  token: number;
  /** When something should next happen. If this passes and nothing did, the sweeper steps in. */
  dueAt: number; enquiries: number; refundTries: number;
};
type Job =
  | { kind: "arrive" | "timeout"; payment: string; n: number }
  | { kind: "reply"; payment: string; n: number; error: ErrorClass | null }
  | { kind: "answer"; payment: string; n: number; charged: boolean; askedAt: number; token: number }
  | { kind: "dispatch" | "enquire" | "refund" | "refunded"; payment: string; token: number }
  | { kind: "webhook"; webhook: Webhook }
  | { kind: "sweep" };
type Event = Job & { at: number; order: number };
export type Mode = "careful" | "naive";
export type Switch = {
  mode: Mode; seed: number; now: number; order: number; run: number; providers: Provider[]; payments: Payment[]; events: Event[]; seen: string[];
  counts: { forged: number; repeated: number; late: number; swept: number; blocked: number };
  /** Anything that contradicts what was already settled. Stays empty unless a guarantee is broken. */
  alarms: string[]; feed: Note[];
};

export const TIMEOUT = 2000, SWEEP_EVERY = 4000, MAX_ATTEMPTS = 4, GIVE_UP_AFTER = 60_000;
const MAX_ENQUIRIES = 4, COOL_DOWN = 8000;
export const done = (p: Payment) => p.state === "succeeded" || p.state === "failed" || p.state === "refunded";

export function create(seed: number, mode: Mode, providers = [provider("north", "Northpay"), provider("harbor", "Harbor"), provider("kite", "Kite")]): Switch {
  const s: Switch = { mode, seed, now: 0, order: 0, run: 1, providers: structuredClone(providers), payments: [], events: [], seen: [], counts: { forged: 0, repeated: 0, late: 0, swept: 0, blocked: 0 }, alarms: [], feed: [] };
  if (mode === "careful") later(s, SWEEP_EVERY, { kind: "sweep" });
  return s;
}
function later(s: Switch, delay: number, job: Job) {
  const e = { ...job, at: s.now + Math.max(1, Math.round(delay)), order: s.order++ } as Event;
  let i = s.events.length;
  while (i > 0 && s.events[i - 1].at > e.at) i--;
  s.events.splice(i, 0, e);
}
const find = (s: Switch, id: string) => s.payments.find((p) => p.id === id)!;
const providerOf = (s: Switch, a: Attempt) => s.providers.find((p) => p.id === a.provider)!;
const say = (s: Switch, p: Payment, text: string, tone: Note["tone"] = "") => { p.log.push({ at: s.now, text, tone }); s.feed = [{ at: s.now, text: `${p.id}: ${text}`, tone }, ...s.feed].slice(0, 30); };
/** Replaces the payment's timer. */
const plan = (s: Switch, p: Payment, delay: number, kind: "dispatch" | "enquire" | "refund") => { p.token++; p.dueAt = s.now + delay; later(s, delay, { kind, payment: p.id, token: p.token }); };
const backoff = (s: Switch, p: Payment, tries: number) => Math.min(8000, 500 * 2 ** tries) * (0.5 + roll(s.seed, "jitter", p.id, tries) / 2);

function move(s: Switch, p: Payment, to: State): boolean {
  if (!LEGAL[p.state].includes(to)) { s.counts.blocked++; say(s, p, `Refused to move from ${p.state} to ${to}`, "warn"); return false; }
  p.state = to;
  return true;
}

/** Health is a moving average of technical results. A declined card says nothing bad about the provider. */
function report(s: Switch, p: Provider, ok: boolean) {
  p.health = p.health * 0.8 + (ok ? 0.2 : 0);
  const b = p.breaker;
  if (ok) { if (b.state !== "closed") p.health = Math.max(p.health, 0.6); p.breaker = { state: "closed", until: 0, failures: 0 }; return; }
  b.failures++;
  if (b.state === "half-open" || b.failures >= 3) p.breaker = { state: "open", until: s.now + COOL_DOWN, failures: b.failures };
}
function route(s: Switch, p: Payment): Provider | null {
  const last = p.attempts.at(-1), avoid = last && last.error !== "busy" ? last.provider : null;
  const usable = s.providers.filter((x) => x.breaker.state === "closed" || (x.breaker.state === "open" && s.now >= x.breaker.until));
  const choices = usable.some((x) => x.id !== avoid) ? usable.filter((x) => x.id !== avoid) : usable;
  if (!choices.length) return null;
  const weight = (x: Provider) => Math.max(0.02, x.health ** 3) / (1 + x.latency / 1000);
  let point = roll(s.seed, "route", p.id, p.attempts.length) * choices.reduce((sum, x) => sum + weight(x), 0);
  return choices.find((x) => (point -= weight(x)) < 0) ?? choices[choices.length - 1];
}

function dispatch(s: Switch, p: Payment) {
  if (p.state !== "created" && p.state !== "processing") return;
  // The rule that prevents double charges: no new attempt while an earlier one might have worked.
  if (p.attempts.some((a) => a.state !== "failed")) return;
  if (p.attempts.length >= MAX_ATTEMPTS || s.now - p.createdAt > GIVE_UP_AFTER) { if (move(s, p, "failed")) say(s, p, s.mode === "careful" ? "Gave up. No attempt took any money" : `Gave up after ${p.attempts.length} attempts, without checking whether one had worked`, "bad"); return; }
  const to = route(s, p);
  if (!to) { say(s, p, "No provider is available, waiting", "warn"); plan(s, p, 2000, "dispatch"); return; }
  if (to.breaker.state === "open") to.breaker.state = "half-open";
  if (p.state === "created") move(s, p, "processing");
  const n = p.attempts.length + 1, a: Attempt = { n, run: s.run, key: `${p.id}-${n}`, provider: to.id, sentAt: s.now, state: "sent", error: null, settledAt: null, via: null };
  // Written down before the call goes out, so a crash can never leave an attempt nobody knows about.
  p.attempts.push(a); p.token++; p.dueAt = s.now + TIMEOUT;
  say(s, p, `Attempt ${n} sent to ${to.name}`);
  if (to.outage) { later(s, 50, { kind: "reply", payment: p.id, n, error: "unreachable" }); return; }
  later(s, latency(s, to, p, n) / 2, { kind: "arrive", payment: p.id, n });
  later(s, TIMEOUT, { kind: "timeout", payment: p.id, n });
}
const latency = (s: Switch, x: Provider, p: Payment, n: number) => x.latency * (0.7 + 0.9 * roll(s.seed, "latency", p.id, n, x.id));

/** The provider's side of the call. */
function arrive(s: Switch, p: Payment, a: Attempt) {
  const x = providerOf(s, a), fate = fateOf(s.seed, x, p.id, a.n);
  if (x.outage || fate === "request lost" || s.now >= a.sentAt + FINAL_AFTER) return;
  const back = latency(s, x, p, a.n) / 2, reply = (error: ErrorClass | null) => { if (a.run === s.run) later(s, back, { kind: "reply", payment: p.id, n: a.n, error }); };
  if (fate === "declined" || fate === "busy") { reply(fate); return; }
  const c = charge(x, a.key, p.id, p.amount, s.now);
  if (fate === "charged") reply(null);
  const luck = (name: string) => roll(s.seed, name, a.key, x.id);
  const send = (type: Webhook["type"], delay: number) => { const w = sign(x.secret, { id: `${a.key}-${type}`, provider: x.id, type, key: a.key, amount: c.amount, at: s.now }); later(s, delay, { kind: "webhook", webhook: w }); return w; };
  if (luck("hook lost") < 0.3) return;
  send("charge.pending", 300 + 7000 * luck("pending delay"));
  const w = send("charge.succeeded", 1500 + 5000 * luck("hook delay"));
  if (luck("hook twice") < 0.3) later(s, 6000 + 3000 * luck("again delay"), { kind: "webhook", webhook: w });
}

/** The single place where evidence about an attempt is accepted, whether it came by reply, webhook, enquiry or file. */
function learn(s: Switch, p: Payment, a: Attempt, error: ErrorClass | null, via: Via) {
  const outcome = error ? "failed" : "succeeded", name = providerOf(s, a).name;
  if (a.state === "succeeded" || a.state === "failed") {
    if (a.state !== outcome && s.mode === "careful") s.alarms.push(`${a.key} was settled as ${a.state}, then ${via} said ${outcome}`);
    return;
  }
  Object.assign(a, { state: outcome, error, via, settledAt: s.now });
  p.token++; p.dueAt = s.now;
  const how = { reply: "", webhook: " Learned from a webhook", enquiry: " Learned by asking", file: " Learned from the day-end file" }[via];
  if (!error) { if (move(s, p, "succeeded")) say(s, p, `${name} charged the customer.${how}`, "good"); return; }
  if (POLICY[error] === "stop") { if (move(s, p, "failed")) say(s, p, `${name} declined the payment. It will not be retried`, "bad"); return; }
  if (p.state !== "processing") move(s, p, "processing");
  const wait = backoff(s, p, a.n);
  say(s, p, `${name}: ${error}. Safe to retry in ${(wait / 1000).toFixed(1)} s.${how}`, "warn");
  plan(s, p, wait, "dispatch");
}

function timedOut(s: Switch, p: Payment, a: Attempt) {
  if (a.state !== "sent") return;
  const x = providerOf(s, a);
  report(s, x, false);
  if (s.mode === "naive") {
    Object.assign(a, { state: "failed", error: "timeout", settledAt: s.now });
    say(s, p, `${x.name} timed out. Assumed it failed and retried`, "bad");
    plan(s, p, 1, "dispatch");
    return;
  }
  a.state = "unknown"; a.error = "timeout";
  if (move(s, p, "unknown")) say(s, p, `${x.name} timed out. The money may have moved, so nothing is retried yet`, "warn");
  p.enquiries = 0; plan(s, p, 800, "enquire");
}

function enquire(s: Switch, p: Payment) {
  const a = p.attempts.find((x) => x.state === "unknown");
  if (!a || (p.state !== "unknown" && p.state !== "review")) return;
  const x = providerOf(s, a);
  p.enquiries++;
  if (p.enquiries > MAX_ENQUIRIES) {
    if (p.state === "unknown" && move(s, p, "review")) say(s, p, `${x.name} will not answer. Parked for the sweeper and a person`, "bad");
    p.token++; p.dueAt = s.now + 8000;
    return;
  }
  plan(s, p, backoff(s, p, p.enquiries) + TIMEOUT, "enquire");
  if (x.outage || roll(s.seed, "answer lost", a.key, p.enquiries, s.now) * 200 < x.losing) { say(s, p, `Asked ${x.name}, no answer`, "warn"); return; }
  later(s, x.latency / 2, { kind: "answer", payment: p.id, n: a.n, charged: x.charges.some((c) => c.key === a.key), askedAt: s.now, token: p.token });
}
function answered(s: Switch, p: Payment, a: Attempt, charged: boolean, askedAt: number) {
  if (a.state !== "unknown") return;
  if (charged) { learn(s, p, a, null, "enquiry"); return; }
  const final = a.sentAt + FINAL_AFTER;
  if (askedAt >= final) { learn(s, p, a, "never arrived", "enquiry"); return; }
  // The request could still be on its way, so "not found" proves nothing yet.
  say(s, p, `${providerOf(s, a).name} has no record yet. Asking again once it can no longer appear`);
  p.enquiries = Math.min(p.enquiries, MAX_ENQUIRIES - 2);
  plan(s, p, Math.max(1, final - s.now), "enquire");
}

function receive(s: Switch, w: Webhook) {
  if (s.mode === "naive") return;
  const from = s.providers.find((x) => x.id === w.provider);
  if (!from || !genuine(from.secret, w, s.now)) { s.counts.forged++; s.feed = [{ at: s.now, text: `Webhook for ${w.key} rejected: the signature is wrong`, tone: "bad" as const }, ...s.feed].slice(0, 30); return; }
  if (s.seen.includes(w.id)) { s.counts.repeated++; return; }
  s.seen.push(w.id);
  const p = s.payments.find((x) => x.attempts.some((a) => a.key === w.key)), a = p?.attempts.find((x) => x.key === w.key);
  if (!p || !a) { s.alarms.push(`Webhook for unknown attempt ${w.key}`); return; }
  if (w.type === "charge.pending") { if (a.state === "succeeded") { s.counts.late++; say(s, p, "A late \"pending\" webhook was ignored"); } return; }
  if (w.amount !== p.amount) { s.alarms.push(`${w.key} was charged ${w.amount}, expected ${p.amount}`); return; }
  learn(s, p, a, null, "webhook");
}

function sendRefund(s: Switch, p: Payment) {
  if (p.state !== "refunding") return;
  const a = p.attempts.find((x) => x.state === "succeeded")!, x = providerOf(s, a), key = `refund-${p.id}`;
  p.refundTries++;
  plan(s, p, TIMEOUT + backoff(s, p, Math.min(4, p.refundTries)), "refund");
  if (x.outage) { say(s, p, `${x.name} is unreachable. The refund will be sent again`, "warn"); return; }
  // A refund is safe to resend without asking, because the key is the same every time.
  if (!refundCharge(x, a.key, key, s.now)) { s.alarms.push(`${a.key} was refunded under another key`); return; }
  if (roll(s.seed, "refund reply", p.id, p.refundTries) * 100 < x.losing) say(s, p, "No reply to the refund. Sending it again with the same key", "warn");
  else later(s, x.latency, { kind: "refunded", payment: p.id, token: p.token });
}

/** Finds payments whose next step is overdue, for example because the process that owned the timer died. */
function sweep(s: Switch) {
  later(s, SWEEP_EVERY, { kind: "sweep" });
  for (const p of s.payments) {
    if (done(p) || s.now - p.dueAt < 1500) continue;
    s.counts.swept++; say(s, p, "The sweeper found this payment stuck");
    const waiting = p.attempts.find((a) => a.state === "sent");
    if (waiting) timedOut(s, p, waiting);
    else if (p.state === "refunding") sendRefund(s, p);
    else if (p.state === "unknown" || p.state === "review") { p.enquiries = 0; enquire(s, p); }
    else dispatch(s, p);
  }
}

function run(s: Switch, e: Event) {
  if (e.kind === "sweep") return sweep(s);
  if (e.kind === "webhook") return receive(s, e.webhook);
  const p = find(s, e.payment);
  if ("token" in e && e.token !== p.token) return;
  switch (e.kind) {
    case "dispatch": return dispatch(s, p);
    case "enquire": return enquire(s, p);
    case "refund": return sendRefund(s, p);
    case "refunded": p.token++; if (move(s, p, "refunded")) say(s, p, "Refund confirmed", "good"); return;
    case "arrive": return arrive(s, p, p.attempts[e.n - 1]);
    case "timeout": return timedOut(s, p, p.attempts[e.n - 1]);
    case "answer": return answered(s, p, p.attempts[e.n - 1], e.charged, e.askedAt);
    case "reply": {
      const a = p.attempts[e.n - 1];
      if (a.state === "sent") report(s, providerOf(s, a), e.error === null || e.error === "declined");
      return learn(s, p, a, e.error, "reply");
    }
  }
}

/** Moves time forward and handles everything that falls due, in order. The state passed in is left alone. */
export function step(from: Switch, ms: number): Switch {
  const s = structuredClone(from), end = s.now + ms;
  while (s.events.length && s.events[0].at <= end) { const e = s.events.shift()!; s.now = e.at; run(s, e); }
  s.now = end;
  return s;
}
export function pay(from: Switch, amount: number): Switch {
  const s = structuredClone(from), id = `P${String(s.payments.length + 1).padStart(3, "0")}`;
  const p: Payment = { id, amount, createdAt: s.now, state: "created", attempts: [], log: [], token: 0, dueAt: s.now, enquiries: 0, refundTries: 0 };
  s.payments.push(p); plan(s, p, 1, "dispatch");
  return s;
}
export function refund(from: Switch, id: string): Switch {
  const s = structuredClone(from), p = find(s, id);
  if (move(s, p, "refunding")) { say(s, p, "Refund requested"); sendRefund(s, p); }
  return s;
}
export const tune = (s: Switch, id: string, change: Partial<Provider>): Switch => ({ ...s, providers: s.providers.map((p) => (p.id === id ? { ...p, ...change } : p)) });
/** The switch process dies. Its timers and open connections are gone. Providers and the network carry on. */
export function crash(from: Switch): Switch {
  const s = structuredClone(from);
  s.run++;
  s.events = s.events.filter((e) => e.kind === "arrive" || e.kind === "webhook" || e.kind === "sweep");
  for (const x of s.providers) if (x.breaker.state === "half-open") x.breaker = { state: "open", until: s.now, failures: 0 };
  s.feed = [{ at: s.now, text: "The switch crashed and restarted. Every timer was lost", tone: "bad" as const }, ...s.feed];
  return s;
}
/** Someone claims a payment succeeded without knowing the provider's secret. */
export function forge(from: Switch, id: string): Switch {
  const s = structuredClone(from), p = find(s, id), a = p.attempts.at(-1);
  receive(s, sign("guessed-secret", { id: `forged-${s.order++}`, provider: a?.provider ?? s.providers[0].id, type: "charge.succeeded", key: a?.key ?? `${id}-1`, amount: p.amount, at: s.now }));
  return s;
}
/** Used by reconciliation, which holds stronger evidence than any single message. */
export const learnFromFile = (s: Switch, p: Payment, a: Attempt) => learn(s, p, a, null, "file");

export const chargesFor = (s: Switch, id: string) => s.providers.flatMap((x) => x.charges.filter((c) => c.payment === id && !c.refund));
/** Customers whose money was taken more than once for one payment, according to the providers themselves. */
export const doubleCharged = (s: Switch) => s.payments.filter((p) => chargesFor(s, p.id).length > 1);
