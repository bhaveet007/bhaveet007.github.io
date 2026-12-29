export type Worker = { id: number; job: number | null; left: number; done: number };
export type Pool = { t: number; next: number; jobs: number; cap: number; channel: number[]; workers: Worker[]; done: number[] };

export const duration = (job: number) => 2 + ((job * 7) % 3);
export const create = (workers: number, jobs: number, cap = 4): Pool =>
  ({ t: 0, next: 1, jobs, cap, channel: [], workers: Array.from({ length: workers }, (_, id) => ({ id, job: null, left: 0, done: 0 })), done: [] });
export const finished = (p: Pool) => p.done.length === p.jobs;
export const serialTime = (jobs: number) => Array.from({ length: jobs }, (_, i) => duration(i + 1)).reduce((a, b) => a + b, 0);

/** One time step: workers progress, the producer fills the buffered channel, idle workers receive. */
export function tick(p: Pool): Pool {
  if (finished(p)) return p;
  const done = [...p.done], channel = [...p.channel];
  let next = p.next;
  const workers = p.workers.map((w) => {
    if (w.job === null) return { ...w };
    if (w.left > 1) return { ...w, left: w.left - 1 };
    done.push(w.job);
    return { ...w, job: null, left: 0, done: w.done + 1 };
  });
  const send = () => { while (channel.length < p.cap && next <= p.jobs) channel.push(next++); };
  send();
  for (const w of workers) if (w.job === null && channel.length) { w.job = channel.shift()!; w.left = duration(w.job); send(); }
  return { ...p, t: p.t + 1, next, channel, workers, done };
}

/** Interleaves load/store pairs the way unsynchronised goroutines can, so some increments are lost. */
export function counter(goroutines: number, each: number, safe: boolean, seed = 7): number {
  if (safe) return goroutines * each;
  let value = 0, s = seed;
  const g = Array.from({ length: goroutines }, () => ({ left: each, loaded: null as number | null }));
  for (let live = g; live.length; live = live.filter((x) => x.left > 0)) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const x = live[Math.floor((s / 2147483648) * live.length)];
    if (x.loaded === null) x.loaded = value;
    else { value = x.loaded + 1; x.loaded = null; x.left--; }
  }
  return value;
}
