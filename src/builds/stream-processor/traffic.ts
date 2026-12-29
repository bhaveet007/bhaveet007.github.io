/** Invented card traffic: payments and lost-card reports that arrive late, out of order and sometimes twice. */
export type Event = { id: number; kind: "payment" | "report"; part: number; key: string; amount: number; time: number };
/** One line of a source log. The same event can appear on two lines when a sender retries. */
export type Entry = { ev: Event; at: number };
export type Traffic = { rng: number; nextId: number; hot: string | null; pending: Entry[]; held: boolean[]; all: Event[] };

export const CARDS = ["ASHA", "RAVI", "MEERA", "KABIR", "ZOYA", "ARJUN"];
export const PARTS = 3;
/** Lost-card reports have their own log, after the payment partitions. */
export const REPORTS = PARTS;

export const newTraffic = (seed: number): Traffic => ({ rng: seed, nextId: 1, hot: null, pending: [], held: Array(PARTS + 1).fill(false), all: [] });

/** Mulberry32. Seeded, so the same run can be repeated with different settings. */
export function random(t: { rng: number }) {
  t.rng = (t.rng + 0x6d2b79f5) | 0;
  let x = Math.imul(t.rng ^ (t.rng >>> 15), 1 | t.rng);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
const upTo = (t: Traffic, n: number) => Math.floor(random(t) * n);
/** Most events are quick. A few come from phones with no signal. */
const delay = (t: Traffic) => { const r = random(t); return r < 0.7 ? upTo(t, 2) : r < 0.93 ? 2 + upTo(t, 4) : 9 + upTo(t, 16); };

/** Creates one second of events, each with the time it will reach its log. */
export function produce(t: Traffic, now: number) {
  const send = (kind: Event["kind"], key: string, amount: number) => {
    const part = kind === "report" ? REPORTS : CARDS.indexOf(key) % PARTS;
    const ev: Event = { id: t.nextId++, kind, part, key, amount, time: now - 1 + upTo(t, 10) / 10 };
    const at = now + delay(t);
    t.all.push(ev);
    t.pending.push({ ev, at });
    if (random(t) < 0.07) t.pending.push({ ev, at: at + 1 + upTo(t, 10) });
  };
  const pay = (key: string) => send("payment", key, 100 * (1 + upTo(t, 30)));
  for (let i = 2 + upTo(t, 3); i > 0; i--) pay(CARDS[upTo(t, CARDS.length)]);
  if (t.hot) for (let i = 0; i < 6; i++) pay(t.hot);
  if (random(t) < 0.06) send("report", CARDS[upTo(t, CARDS.length)], 0);
}

/** Moves everything that has arrived by `now` into the logs. A held partition delivers nothing until released. */
export function deliver(t: Traffic, logs: Entry[][], now: number) {
  const due = (e: Entry) => e.at <= now && !t.held[e.ev.part];
  for (const e of t.pending.filter(due).sort((a, b) => a.at - b.at)) logs[e.ev.part].push({ ev: e.ev, at: now });
  t.pending = t.pending.filter((e) => !due(e));
}
