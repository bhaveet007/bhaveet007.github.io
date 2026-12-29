export const TOPICS = ["payments.initiated", "payments.validated", "ledger.updated"] as const;
export const PARTITIONS = 3, MAX_ATTEMPTS = 3;
export type Msg = { id: number; key: string; poison: boolean; attempts: number };
export type Status = "up" | "paused" | "down";
export type Cluster = {
  logs: Msg[][][]; committed: number[][]; consumers: Status[][]; applied: number[][];
  duplicates: number; dlq: Msg[]; notified: number; nextId: number; events: string[];
};
const grid = <T,>(f: () => T) => TOPICS.map(() => Array.from({ length: PARTITIONS }, f));
export const create = (): Cluster => ({
  logs: grid<Msg[]>(() => []), committed: grid(() => 0), consumers: grid<Status>(() => "up"), applied: TOPICS.map(() => []),
  duplicates: 0, dlq: [], notified: 0, nextId: 1, events: [],
});
export function partitionFor(key: string) {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h % PARTITIONS;
}
/** Which consumer owns each partition. A paused consumer keeps its partitions; a crashed one loses them. */
export function owners(status: Status[]): (number | null)[] {
  const alive = status.flatMap((s, i) => (s === "down" ? [] : [i]));
  return Array.from({ length: PARTITIONS }, (_, p) => (status[p] !== "down" ? p : alive.length ? alive[p % alive.length] : null));
}
export const lag = (c: Cluster, topic: number) => c.logs[topic].reduce((n, log, p) => n + log.length - c.committed[topic][p], 0);
const say = (c: Cluster, e: string) => { c.events = [e, ...c.events].slice(0, 6); };
const put = (c: Cluster, topic: number, m: Msg) => c.logs[topic][partitionFor(m.key)].push({ ...m, attempts: 0 });

export function publish(prev: Cluster, topic: number, keys: string[], poison = false): Cluster {
  const c = structuredClone(prev);
  for (const key of keys) put(c, topic, { id: c.nextId++, key, poison, attempts: 0 });
  say(c, poison ? `Published an invalid event for ${keys[0]}.` : `Published ${keys.length} event${keys.length > 1 ? "s" : ""} to ${TOPICS[topic]}.`);
  return c;
}
/** The business effect. Skipping ids already applied is what makes redelivery safe. */
function apply(c: Cluster, topic: number, m: Msg) {
  if (c.applied[topic].includes(m.id)) { c.duplicates++; say(c, `Event #${m.id} arrived again in ${TOPICS[topic]} and was skipped.`); return; }
  c.applied[topic].push(m.id);
  if (topic + 1 < TOPICS.length) put(c, topic + 1, m); else c.notified++;
}
export function tick(prev: Cluster): Cluster {
  const c = structuredClone(prev);
  for (let t = TOPICS.length - 1; t >= 0; t--) {
    const own = owners(c.consumers[t]);
    for (let who = 0; who < PARTITIONS; who++) {
      if (c.consumers[t][who] !== "up") continue;
      const mine = own.flatMap((o, p) => (o === who && c.committed[t][p] < c.logs[t][p].length ? [p] : []));
      if (!mine.length) continue;
      const p = mine.sort((a, b) => c.logs[t][b].length - c.committed[t][b] - (c.logs[t][a].length - c.committed[t][a]))[0];
      const m = c.logs[t][p][c.committed[t][p]];
      if (m.poison) {
        m.attempts++;
        if (m.attempts < MAX_ATTEMPTS) { say(c, `Event #${m.id} failed validation, attempt ${m.attempts} of ${MAX_ATTEMPTS}. Partition ${p} waits.`); continue; }
        if (!c.dlq.some((d) => d.id === m.id)) c.dlq.push({ ...m });
        say(c, `Event #${m.id} moved to the dead-letter queue. Partition ${p} continues.`);
      } else apply(c, t, m);
      c.committed[t][p]++;
    }
  }
  return c;
}
export function setConsumer(prev: Cluster, topic: number, who: number, status: Status): Cluster {
  const c = structuredClone(prev);
  if (status === "down") {
    // The worst moment to crash: after the effect is applied, before the offset is committed.
    const p = owners(c.consumers[topic]).findIndex((o, i) => o === who && c.committed[topic][i] < c.logs[topic][i].length);
    const m = p < 0 ? undefined : c.logs[topic][p][c.committed[topic][p]];
    if (m && !m.poison && !c.applied[topic].includes(m.id)) apply(c, topic, m);
  }
  c.consumers[topic][who] = status;
  say(c, { up: `Consumer ${who + 1} is running.`, paused: `Consumer ${who + 1} is paused. It keeps its partitions, so lag builds.`, down: `Consumer ${who + 1} crashed before committing. Its partitions move to the others.` }[status]);
  return c;
}
export function replay(prev: Cluster, topic: number): Cluster {
  const c = structuredClone(prev);
  c.committed[topic] = c.committed[topic].map(() => 0);
  say(c, `Offsets for ${TOPICS[topic]} were reset to 0. Every event will be read again.`);
  return c;
}
