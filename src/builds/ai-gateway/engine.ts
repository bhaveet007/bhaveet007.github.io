import { ANSWERS, CASES, FAQ, MODELS, PROMPTS, TENANTS, TOOLS, type Cap, type ToolName } from "./content.ts";
import { modelReply, modelWants, placeholders, redact, restore, screen, similarity, type ToolCall, type Vault } from "./guards.ts";

export type Kind = "faq" | "task" | "reason";
export type Mode = "up" | "slow" | "down";
export type Policy = "cost" | "latency" | "balanced";
/** All money is whole nanodollars. `hold` is set aside before the call, `cost` is what it came to. */
export type Attempt = { n: number; model: string; start: number; end: number; limit: number; fails: boolean; status: "running" | "ok" | "error" | "timeout" | "cancelled"; stopped: number; hedge: boolean; tokensIn: number; tokensOut: number; hold: number; cost: number };
export type Tool = ToolCall & { state: "ran" | "waiting" | "approved" | "rejected" | "denied" | "expired"; since: number };
export type Req = {
  id: number; tenant: string; kind: Kind; text: string; vault: Vault; intent?: string; flags: string[]; prompt: string; created: number; deadline: number; started?: number; ended?: number;
  estimate: number; tag: number; status: "queued" | "running" | "waiting" | "done" | "refused" | "failed"; reason: string; attempts: Attempt[]; retryAt: number; reply: string; tool?: Tool; hit?: { from: number; like: string; score: number; wrong: boolean };
};
export type Model = { id: string; mode: Mode; seen: number; breaker: "closed" | "open" | "trial"; fails: number; openedAt: number; probing: boolean; billed: number };
export type Tenant = { id: string; tokens: number; spent: number; held: number; budget: number; lastTag: number; flood: number };
export type Cached = { req: number; tenant: string; prompt: string; text: string; reply: string; intent?: string; at: number };
export type Entry = { n: number; at: number; req: number; stage: string; text: string; hash: string };
export type Config = { policy: Policy; fair: boolean; hedge: boolean; threshold: number; traffic: boolean };
export type Rollout = { version: string; stage: "blocked" | "canary" | "promoted" | "rolled back"; results: { name: string; critical: boolean; live: boolean; next: boolean }[]; live: { n: number; out: number }; next: { n: number; out: number } };
export type Command =
  | { do: "send"; tenant: string; kind: Kind; text: string; intent?: string } | { do: "flood"; tenant: string } | { do: "mode"; model: string; mode: Mode }
  | { do: "config"; set: Partial<Config> } | { do: "decide"; req: number; approve: boolean } | { do: "release"; version: string } | { do: "budget"; tenant: string; nanos: number };
export type World = {
  seed: number; rng: number; tick: number; now: number; nextReq: number; vtime: number; config: Config; models: Model[]; tenants: Tenant[]; requests: Req[]; cache: Cached[]; live: string; rollout: Rollout | null;
  ledger: { req: number; attempt: number; tenant: string; model: string; nanos: number }[]; toolRuns: { req: number; tool: ToolName; order: string; amount: number; approved: boolean }[]; audit: Entry[]; commands: { tick: number; cmd: Command }[];
};

export const STEP = 100, SLOTS = 4, MAX_ATTEMPTS = 4, QUEUE_LIMIT = 30, COOL_OFF = 3000, APPROVAL_TIME = 60_000, CACHE_TIME = 120_000, CANARY_SHARE = 30, SESSION = 1500;
export const RULES: Record<Kind, { needs: Cap; quality: number; maxOut: number; time: number }> = { faq: { needs: "chat", quality: 60, maxOut: 200, time: 6000 }, task: { needs: "tools", quality: 70, maxOut: 300, time: 6000 }, reason: { needs: "reasoning", quality: 85, maxOut: 500, time: 9000 } };
const spec = (id: string) => MODELS.find((m) => m.id === id)!, setup = (id: string) => TENANTS.find((t) => t.id === id)!, promptOf = (id: string) => PROMPTS.find((p) => p.id === id)!;
export const tokensOf = (text: string) => Math.ceil(text.length / 4);
const fnv = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return (h ^ (h >>> 13)) >>> 0; };
/** Each call draws from its own numbers, so one request's luck never depends on what else is running. */
const luck = (w: World, ...key: (string | number)[]) => fnv(`${w.seed}/${key.join("/")}`) / 4294967296;
const next = (w: World) => { w.rng = (Math.imul(w.rng, 1664525) + 1013904223) >>> 0; return (w.rng >>> 8) / 16777216; };

export const create = (seed = 1): World => ({
  seed, rng: seed * 7919 + 17, tick: 0, now: 0, nextReq: 1, vtime: 0, config: { policy: "cost", fair: true, hedge: true, threshold: 0.9, traffic: true }, live: "v1", rollout: null,
  models: MODELS.map((m) => ({ id: m.id, mode: "up", seen: m.latency, breaker: "closed", fails: 0, openedAt: 0, probing: false, billed: 0 })), tenants: TENANTS.map((t) => ({ id: t.id, tokens: t.capacity, spent: 0, held: 0, budget: t.budget, lastTag: 0, flood: 0 })),
  requests: [], cache: [], ledger: [], toolRuns: [], audit: [], commands: [],
});
const isOpen = (r: Req) => r.status === "queued" || r.status === "running" || r.status === "waiting";
/** The rules below edit a private copy, so callers can treat every world as unchanging. Closed requests are shared. */
const draft = (w: World): World => ({ ...w, config: { ...w.config }, models: w.models.map((m) => ({ ...m })), tenants: w.tenants.map((t) => ({ ...t })), requests: w.requests.map((r) => (isOpen(r) ? { ...r, attempts: r.attempts.map((a) => ({ ...a })), ...(r.tool && { tool: { ...r.tool } }) } : r)), cache: [...w.cache], ledger: [...w.ledger], toolRuns: [...w.toolRuns], audit: [...w.audit], commands: [...w.commands], rollout: w.rollout && { ...w.rollout, live: { ...w.rollout.live }, next: { ...w.rollout.next } } });

const seal = (before: string, e: Omit<Entry, "hash">) => fnv(`${before}|${e.n}|${e.at}|${e.req}|${e.stage}|${e.text}`).toString(16).padStart(8, "0");
function log(w: World, req: number, stage: string, text: string) { const e = { n: w.audit.length + 1, at: w.now, req, stage, text }; w.audit.push({ ...e, hash: seal(w.audit.at(-1)?.hash ?? "", e) }); }
/** Returns the first entry that no longer matches the chain, or 0 when the log is intact. */
export const checkAudit = (audit: Entry[]) => audit.find((e, i) => e.hash !== seal(audit[i - 1]?.hash ?? "", e))?.n ?? 0;
function close(w: World, r: Req, status: Req["status"], reason: string) { r.status = status; r.reason = reason; r.ended = w.now; log(w, r.id, status, reason); }

function submit(w: World, tenant: string, kind: Kind, raw: string, intent?: string) {
  const t = w.tenants.find((x) => x.id === tenant)!, { text, vault } = redact(raw), rule = RULES[kind], id = w.nextReq++, canary = w.rollout?.stage === "canary" && luck(w, "canary", w.rollout.version, id) * 100 < CANARY_SHARE;
  const prompt = canary ? w.rollout!.version : w.live, estimate = tokensOf(promptOf(prompt).text + text) + rule.maxOut;
  const r: Req = { id, tenant, kind, text, vault, intent, flags: screen(text), prompt, created: w.now, deadline: w.now + rule.time, estimate, tag: 0, status: "queued", reason: "", attempts: [], retryAt: 0, reply: "" };
  w.requests.push(r);
  log(w, id, "received", `${setup(tenant).name}: "${text}"`);
  const hidden = Object.keys(vault).length;
  if (hidden) log(w, id, "redact", `${hidden} personal ${hidden === 1 ? "value" : "values"} replaced before anything is stored or sent.`);
  if (r.flags.length) log(w, id, "screen", `Looks like an injection: ${r.flags.join(", ")}. Recorded as a hint, not blocked.`);
  log(w, id, "prompt", `Uses prompt ${prompt}${canary ? " (canary)" : ""}.`);
  if (kind === "faq" && !r.flags.length) {
    // The tenant is matched before any similarity is computed, so another tenant's answer can never be a candidate.
    const near = w.cache.filter((c) => c.tenant === tenant && c.prompt === prompt && w.now - c.at < CACHE_TIME && placeholders(c.text) === placeholders(text)).map((c) => ({ c, score: similarity(c.text, text) })).sort((a, b) => b.score - a.score)[0];
    if (near && near.score >= w.config.threshold) {
      r.hit = { from: near.c.req, like: near.c.text, score: near.score, wrong: !!intent && near.c.intent !== intent };
      r.reply = restore(near.c.reply, vault);
      log(w, id, "cache", `Hit at ${near.score.toFixed(2)}: "${near.c.text}"`);
      return close(w, r, "done", "Answered from this tenant's cache at no cost.");
    }
    log(w, id, "cache", near ? `Miss. The closest was ${near.score.toFixed(2)}, below ${w.config.threshold.toFixed(2)}.` : "Miss. Nothing stored for this tenant yet.");
  }
  if (t.tokens < estimate) return close(w, r, "refused", `Over quota: needs ${estimate} tokens, ${Math.floor(t.tokens)} left.`);
  if (w.requests.filter((o) => o.status === "queued" && o.tenant === tenant).length > QUEUE_LIMIT) return close(w, r, "refused", "This tenant's queue is full.");
  t.tokens -= estimate;
  // Virtual finish time: each request is stamped as if its tenant had a lane of its own.
  r.tag = t.lastTag = Math.max(w.vtime, t.lastTag) + estimate / setup(tenant).weight;
  log(w, id, "queue", `Quota ok, ${estimate} tokens reserved. Waiting for a free slot.`);
}

const canCall = (w: World, m: Model) => m.breaker === "closed" || (m.breaker === "open" && w.now - m.openedAt >= COOL_OFF) || (m.breaker === "trial" && !m.probing);
const holdFor = (r: Req, id: string) => { const m = spec(id); return tokensOf(promptOf(r.prompt).text + r.text) * m.priceIn + RULES[r.kind].maxOut * m.priceOut; };
/** Models able to do this job, best first for the chosen policy, with the reason each other model was passed over. */
export function route(w: World, r: Req): { order: Model[]; skipped: string[]; waiting: boolean } {
  const rule = RULES[r.kind], left = r.deadline - w.now, t = w.tenants.find((x) => x.id === r.tenant)!, skipped: string[] = [];
  let waiting = false;
  const fit = w.models.filter((m) => {
    const s = spec(m.id), why = !s.caps.includes(rule.needs) || s.quality < rule.quality ? "not able" : r.attempts.some((a) => a.model === m.id && a.status === "running") ? "already asked" : !canCall(w, m) ? "circuit open" : m.seen > left ? "too slow for the time left" : t.spent + t.held + holdFor(r, m.id) > t.budget ? "over budget" : "";
    if (why === "circuit open") waiting = true;
    if (why) skipped.push(`${s.name} ${why}`);
    return !why;
  });
  const tried = (m: Model) => r.attempts.filter((a) => a.model === m.id).length, dear = Math.max(1, ...fit.map((m) => holdFor(r, m.id))), slow = Math.max(1, ...fit.map((m) => m.seen));
  const score = (m: Model) => ({ cost: holdFor(r, m.id), latency: m.seen, balanced: holdFor(r, m.id) / dear + m.seen / slow })[w.config.policy];
  return { order: fit.sort((a, b) => tried(a) - tried(b) || score(a) - score(b) || (a.id < b.id ? -1 : 1)), skipped, waiting };
}
function launch(w: World, r: Req, hedge: boolean): boolean {
  const { order, skipped, waiting } = route(w, r), m = order[0], first = !r.attempts.length;
  if (!m) {
    if (hedge) return false;
    if (waiting) r.retryAt = w.now + 200;
    else close(w, r, skipped.some((s) => s.includes("over budget")) ? "refused" : "failed", `No model can take this: ${skipped.join(", ")}.`);
    return false;
  }
  const t = w.tenants.find((x) => x.id === r.tenant)!, s = spec(m.id), n = r.attempts.length + 1, tail = luck(w, r.id, n, "tail") < 0.06 ? 3.5 : 1, wordy = /in detail/.test(promptOf(r.prompt).text) ? 2.2 : 1, trial = m.breaker !== "closed";
  if (trial) { m.breaker = "trial"; m.probing = true; }
  const time = m.mode === "down" ? 200 : s.latency * (0.75 + 0.5 * luck(w, r.id, n, "time")) * tail * (m.mode === "slow" ? 5 : 1), hold = holdFor(r, m.id);
  t.held += hold;
  r.attempts.push({ n, model: m.id, start: w.now, end: w.now + time, limit: Math.min(r.deadline, w.now + Math.max(2500, m.seen * 4)), fails: m.mode === "down", status: "running", stopped: 0, hedge, tokensIn: tokensOf(promptOf(r.prompt).text + r.text), tokensOut: Math.min(RULES[r.kind].maxOut, Math.round((50 + 80 * luck(w, r.id, "length")) * wordy)), hold, cost: 0 });
  log(w, r.id, hedge ? "hedge" : first ? "route" : "fallback", `${hedge ? "No answer yet, so also asking" : trial ? "Trial call to" : "Sent to"} ${s.name}.${skipped.length ? ` Passed over: ${skipped.join(", ")}.` : ""}`);
  return true;
}
/** The only place money moves. The hold is released and the real cost is written once, to the ledger and both totals. */
function settle(w: World, r: Req, a: Attempt, status: Attempt["status"]) {
  const s = spec(a.model), t = w.tenants.find((x) => x.id === r.tenant)!, m = w.models.find((x) => x.id === a.model)!, share = Math.min(1, (w.now - a.start) / (a.end - a.start));
  const out = status === "ok" ? a.tokensOut : status === "cancelled" ? Math.floor(a.tokensOut * share) : 0;
  a.status = status; a.stopped = w.now; a.tokensOut = out;
  a.cost = status === "error" ? 0 : a.tokensIn * s.priceIn + out * s.priceOut;
  t.held -= a.hold; t.spent += a.cost; m.billed += a.cost;
  w.ledger.push({ req: r.id, attempt: a.n, tenant: r.tenant, model: a.model, nanos: a.cost });
  if (status === "ok") { m.seen += (w.now - a.start - m.seen) * 0.3; if (m.breaker !== "closed") log(w, r.id, "breaker", `${s.name} answered, so its circuit closes.`); m.breaker = "closed"; m.fails = 0; m.probing = false; }
  else if (status === "cancelled") { m.probing = false; m.seen = Math.max(m.seen, m.seen + (w.now - a.start - m.seen) * 0.3); }
  else { m.fails++; m.probing = false; if (m.breaker === "trial" || (m.breaker === "closed" && m.fails >= 3)) { m.breaker = "open"; m.openedAt = w.now; log(w, r.id, "breaker", `${s.name} failed ${m.fails} times in a row. Its circuit opens for ${COOL_OFF / 1000} seconds.`); } }
}

function runTool(w: World, r: Req, approved: boolean) { const c = r.tool!; w.toolRuns.push({ req: r.id, tool: c.tool, order: c.order, amount: c.amount, approved }); log(w, r.id, "tool", c.tool === "issue_refund" ? `Refund of $${c.amount} on order ${c.order} issued once (simulated).` : `Looked up order ${c.order} (simulated).`); }
function answer(w: World, r: Req, a: Attempt) {
  const t = w.tenants.find((x) => x.id === r.tenant)!, wants = r.kind === "faq" ? null : modelWants(r.text), masked = modelReply(promptOf(r.prompt).text, r.text, r.kind === "faq" && r.intent ? ANSWERS[r.intent] : undefined);
  r.reply = restore(masked, r.vault);
  t.tokens = Math.min(setup(t.id).capacity, t.tokens + Math.max(0, r.estimate - a.tokensIn - a.tokensOut));
  log(w, r.id, "answer", `${spec(a.model).name} answered in ${Math.round(w.now - a.start)} ms with ${a.tokensOut} tokens.`);
  if (w.rollout?.stage === "canary") { const side = r.prompt === w.rollout.version ? w.rollout.next : w.rollout.live; side.n++; side.out += a.tokensOut; }
  if (r.kind === "faq" && !r.flags.length) w.cache = [...w.cache.filter((c) => !(c.tenant === r.tenant && c.prompt === r.prompt && c.text === r.text)), { req: r.id, tenant: r.tenant, prompt: r.prompt, text: r.text, reply: masked, intent: r.intent, at: w.now }].slice(-60);
  if (!wants) return close(w, r, "done", "Answered by a model.");
  const rule = TOOLS[wants.tool];
  r.tool = { ...wants, state: "denied", since: w.now };
  log(w, r.id, "tool", `The model asks to run ${wants.tool}${wants.amount ? ` for $${wants.amount}` : ""} on order ${wants.order}.`);
  if (!setup(r.tenant).tools.includes(wants.tool)) { r.reply = "I cannot do that here."; return close(w, r, "done", `Tool denied: ${wants.tool} is not on ${setup(r.tenant).name}'s allow list.`); }
  if (wants.amount > (rule.maxAmount ?? Infinity)) { r.reply = "I cannot do that here."; return close(w, r, "done", `Tool denied: $${wants.amount} is above the limit of $${rule.maxAmount}.`); }
  if (rule.consequential) { r.tool.state = "waiting"; r.status = "waiting"; log(w, r.id, "approval", "This moves money, so a person must approve it."); return; }
  r.tool.state = "ran"; runTool(w, r, false); close(w, r, "done", "Answered by a model with one lookup.");
}
function decide(w: World, r: Req | undefined, approve: boolean, expired = false) {
  if (r?.status !== "waiting" || !r.tool) return;
  r.tool.state = expired ? "expired" : approve ? "approved" : "rejected";
  log(w, r.id, "approval", expired ? "Nobody decided in time, so the answer is no." : approve ? "Approved by the reviewer." : "Rejected by the reviewer.");
  if (approve) runTool(w, r, true);
  r.reply = approve ? "Your refund is on its way." : "We could not complete this request.";
  close(w, r, "done", approve ? "Tool ran after approval." : "Nothing was refunded.");
}
function work(w: World, r: Req) {
  for (const a of r.attempts) {
    if (a.status !== "running" || r.status !== "running") continue;
    if (a.end <= w.now && a.end <= a.limit) {
      settle(w, r, a, a.fails ? "error" : "ok");
      if (a.fails) log(w, r.id, "error", `${spec(a.model).name} returned an error.`);
      else { for (const o of r.attempts) if (o.status === "running") { settle(w, r, o, "cancelled"); log(w, r.id, "cancel", `${spec(o.model).name} was slower and is cancelled. Its partial work still costs money.`); } answer(w, r, a); return; }
    } else if (a.limit <= w.now) { settle(w, r, a, "timeout"); log(w, r.id, "timeout", `${spec(a.model).name} gave no answer in time.`); }
  }
  if (w.now >= r.deadline) { for (const o of r.attempts) if (o.status === "running") settle(w, r, o, "cancelled"); return close(w, r, "failed", "The deadline passed."); }
  const busy = r.attempts.filter((a) => a.status === "running"), expected = busy[0] && w.models.find((m) => m.id === busy[0].model)!.seen;
  if (!busy.length) {
    if (r.attempts.length >= MAX_ATTEMPTS) return close(w, r, "failed", `Gave up after ${MAX_ATTEMPTS} attempts.`);
    if (!r.retryAt) r.retryAt = w.now + 80 * 2 ** (r.attempts.length - 1) * (0.5 + luck(w, r.id, r.attempts.length, "jitter"));
    if (w.now >= r.retryAt) { r.retryAt = 0; launch(w, r, false); }
  } else if (w.config.hedge && busy.length === 1 && r.attempts.length < MAX_ATTEMPTS && !r.attempts.some((a) => a.hedge) && w.now - busy[0].start > Math.max(300, 1.4 * expected!)) launch(w, r, true);
}

function advance(w: World) {
  w.tick++; w.now += STEP;
  for (const t of w.tenants) { t.tokens = Math.min(setup(t.id).capacity, t.tokens + (setup(t.id).refill * STEP) / 1000); for (let i = 0; i < 3 && t.flood; i++) { t.flood--; submit(w, t.id, "task", `Check order ${1000 + Math.floor(next(w) * 9000)} and write a status update.`); } }
  // Remembered slowness fades, so a model that recovered gets asked again.
  for (const m of w.models) m.seen += (spec(m.id).latency - m.seen) * 0.004;
  if (w.config.traffic && w.requests.length < SESSION && next(w) < 0.24) {
    const tenant = TENANTS[Math.floor(next(w) * TENANTS.length)].id, dice = next(w), ask = FAQ[Math.floor(next(w) * FAQ.length)], number = 1000 + Math.floor(next(w) * 9000);
    if (dice < 0.6) submit(w, tenant, "faq", ask.text, ask.intent); else if (dice < 0.85) submit(w, tenant, "task", `Check order ${number} and write a status update.`); else submit(w, tenant, "reason", `Compare both versions of clause ${number} and list the risks.`);
  }
  for (const r of w.requests) { if (r.status === "running") work(w, r); else if (r.status === "waiting" && w.now - r.tool!.since >= APPROVAL_TIME) decide(w, r, false, true); else if (r.status === "queued" && w.now >= r.deadline) close(w, r, "failed", "The deadline passed while waiting in the queue."); }
  const queued = w.requests.filter((r) => r.status === "queued").sort((a, b) => (w.config.fair ? a.tag - b.tag : 0) || a.id - b.id);
  let busy = w.requests.filter((r) => r.status === "running").length;
  for (const r of queued) { if (busy >= SLOTS) break; r.status = "running"; r.started = w.now; w.vtime = Math.max(w.vtime, r.tag); launch(w, r, false); if ((r.status as Req["status"]) === "running") busy++; }
  const roll = w.rollout;
  if (roll?.stage === "canary" && roll.next.n >= 8 && roll.live.n >= 8) {
    const more = roll.next.out / roll.next.n / (roll.live.out / roll.live.n);
    if (more > 1.3) roll.stage = "rolled back"; else { roll.stage = "promoted"; w.live = roll.version; }
    log(w, 0, "release", `${roll.version} ${roll.stage}: its answers are ${more.toFixed(2)} times as long as those of the live prompt.`);
  }
}
export function gate(live: string, version: string): Rollout["results"] { const run = (id: string, c: (typeof CASES)[number]) => c.pass(modelReply(promptOf(id).text, c.input)); return CASES.map((c) => ({ name: c.name, critical: c.critical, live: run(live, c), next: run(version, c) })); }

function execute(w: World, cmd: Command) {
  w.commands.push({ tick: w.tick, cmd });
  if (cmd.do === "send") submit(w, cmd.tenant, cmd.kind, cmd.text, cmd.intent);
  else if (cmd.do === "flood") w.tenants.find((t) => t.id === cmd.tenant)!.flood = 60;
  else if (cmd.do === "config") Object.assign(w.config, cmd.set);
  else if (cmd.do === "decide") decide(w, w.requests.find((r) => r.id === cmd.req), cmd.approve);
  else if (cmd.do === "budget") w.tenants.find((t) => t.id === cmd.tenant)!.budget = cmd.nanos;
  else if (cmd.do === "mode") {
    w.models.find((m) => m.id === cmd.model)!.mode = cmd.mode;
    if (cmd.mode === "down") for (const r of w.requests) if (r.status === "running") for (const a of r.attempts) if (a.model === cmd.model && a.status === "running") { a.fails = true; a.end = Math.min(a.end, w.now + STEP); }
    log(w, 0, "provider", `${spec(cmd.model).name} is now ${cmd.mode}.`);
  } else {
    const results = gate(w.live, cmd.version), ok = results.every((r) => r.next || !r.critical) && results.filter((r) => r.next).length >= results.filter((r) => r.live).length;
    w.rollout = { version: cmd.version, stage: ok ? "canary" : "blocked", results, live: { n: 0, out: 0 }, next: { n: 0, out: 0 } };
    log(w, 0, "release", ok ? `${cmd.version} passed the checks and now gets ${CANARY_SHARE}% of requests.` : `${cmd.version} failed the checks and was not released.`);
  }
}
export const tick = (w: World, steps = 1): World => { const d = draft(w); for (let i = 0; i < steps; i++) advance(d); return d; };
export const act = (w: World, cmd: Command): World => { const d = draft(w); execute(d, cmd); return d; };
/** Runs the session again from its seed and recorded commands. Same inputs, same decisions, same audit log. */
export function replay(seed: number, commands: World["commands"], ticks: number): World {
  const w = create(seed);
  for (const { tick: at, cmd } of commands) { while (w.tick < at) advance(w); execute(w, cmd); }
  while (w.tick < ticks) advance(w);
  return w;
}
export const costOf = (r: Req) => r.attempts.reduce((n, a) => n + a.cost, 0);
/** Three independent sums of the same money, plus the ledger. They must always agree to the nanodollar. */
export const totals = (w: World) => ({ ledger: w.ledger.reduce((n, l) => n + l.nanos, 0), tenants: w.tenants.reduce((n, t) => n + t.spent, 0), models: w.models.reduce((n, m) => n + m.billed, 0), requests: w.requests.reduce((n, r) => n + costOf(r), 0) });
/** What a threshold would do if every other wording in the question list were already cached. */
export function cacheCurve(threshold: number) {
  let right = 0, wrong = 0;
  for (const q of FAQ) { const best = FAQ.filter((o) => o !== q).map((o) => ({ o, s: similarity(o.text, q.text) })).sort((a, b) => b.s - a.s)[0]; if (best.s >= threshold) { if (best.o.intent === q.intent) right++; else wrong++; } }
  return { right: right / FAQ.length, wrong: wrong / FAQ.length };
}
export const waits = (w: World, tenant: string, last = 12) => { const l = w.requests.filter((r) => r.tenant === tenant && r.started !== undefined).slice(-last); return l.length ? l.reduce((n, r) => n + r.started! - r.created, 0) / l.length : 0; };
