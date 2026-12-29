import type { BuildMeta } from "../types";
export default {
  slug: "stream-processor", name: "Counting correctly when events arrive late", rail: "dist",
  problem: "Live dashboards and fraud rules give wrong answers when events arrive late, out of order or twice, or when a machine dies halfway through a count.",
  summary: "A small stream processor that totals card spending per time window and matches payments to lost-card reports. It tracks when things happened separately from when they arrived, corrects published totals when late payments turn up, and recovers from crashes without counting anything twice.",
  tryThis: [
    "Switch publishing to \"Straight away\". The same crash now makes some totals too high. Switch back and they are exact.",
    "Set \"Accept late payments for\" to 0 and see payments from the partition that was cut off turn into crosses.",
    "Make card ZOYA hot and wait ten seconds. Lag grows on its partition. Then turn on splitting.",
    "Cut off a partition with \"Skip silent partitions\" off. The watermark stops and no window can close.",
  ],
  decisions: [
    ["Barriers for checkpoints", "A marker travels through the data, and each task saves its state when the marker has arrived on every input. All the saved pieces describe the same moment, without stopping the pipeline."],
    ["Publish with the checkpoint", "Results are held until the checkpoint that covers them is complete, then written in one transaction with its id. The cost is delay: results appear every eight seconds."],
    ["Counters decide what is late", "Lateness is judged once, where the event still has its id. So everything refused is listed by name, and nothing is dropped silently."],
    ["Take back, then replace", "A corrected total removes the old row and adds the new one. This works for sessions too, where one late payment can join two sessions into one."],
    ["Split only busy cards", "Spreading every card would double the work for no gain. Only cards above a set rate are spread, and a second stage adds the parts together."],
  ],
  limits: [
    "Everything runs in one browser tab. Workers, partitions and durable storage are simulated, so there is no real network or disk.",
    "Exactly-once covers the published totals. An outside action, such as sending a text message, would still need its own way to ignore repeats.",
    "A crash restarts the whole pipeline from the checkpoint. Production systems can sometimes restart only the part that failed.",
    "A repeat that arrives long after its window is final is listed as too late, because its id has been forgotten. It is never counted.",
    "Splitting helps the totals. The lost-card match still needs each card in one place.",
  ],
  topics: ["Stream processing and windowing", "Event time versus processing time", "Windows: tumbling, sliding, session", "Watermarks and late arrivals", "Stateful stream processing", "Exactly-once boundaries", "Checkpointing", "Replay and recovery", "Partition ordering", "Stream joins", "Consumer lag", "Real-time aggregation", "Hot key mitigation", "Backpressure", "Out-of-order events", "Deduplication", "Delivery semantics"],
  excerpt: `function onBarrier(s: State, task: Task, from: string, id: number) {
  // Reading past a barrier on one input would mix the next checkpoint's data into this one. So that input waits.
  task.blocked.push(from);
  if (task.blocked.length < task.inputs.length) return;
  task.blocked = [];
  const op = task.op;
  if (op.role === "sink") { op.prepared.push({ id, outs: op.tx, mark: task.mark }); op.tx = []; }
  acknowledge(s, task, id);
}
function acknowledge(s: State, task: Task, id: number) {
  if (s.checkpoint?.id !== id) return;
  s.checkpoint.acks[task.id] = structuredClone({ op: task.op, mark: task.mark, marks: task.marks });
  for (const to of task.outputs) task.outbox.push({ to, el: { t: "barrier", id } });
  if (Object.keys(s.checkpoint.acks).length < TASKS.length) return;
  s.saved = { id, at: s.now, tasks: s.checkpoint.acks };
  s.checkpoint = null; s.commitDue = true;
  // Below this time every counter would refuse an event, so its id no longer needs remembering.
  s.stable = Math.min(...[...COUNTERS, ...JOINS].map((t) => s.saved!.tasks[t].mark));
}`,
} satisfies BuildMeta;
