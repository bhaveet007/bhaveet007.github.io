import type { Area } from "./types";

export default {
  slug: "streaming", title: "Streaming", rail: "dist",
  intro: "Streaming systems compute answers over data that never ends and arrives out of order. The hard part is deciding when a result is finished, and recovering without counting twice.",
  demo: { href: "/builds/stream-processor", label: "Run the stream processor" },
  groups: [
    { name: "Time and windows", topics: [
      ["Event time versus processing time", "Event time is when it happened, processing time is when you saw it. Only event time gives the same answer when data is replayed."],
      ["Tumbling, sliding and session windows", "Tumbling windows do not overlap, sliding ones do, and sessions close after a gap in activity. Overlap multiplies the state kept."],
      ["Watermarks and late arrivals", "A watermark estimates that all events up to a time have arrived. Set it early and you miss data; late and results wait."],
      ["Dataflow model and Apache Beam", "Separates what is computed, where in event time, when results are emitted and how later results refine earlier ones."],
    ] },
    { name: "State and recovery", topics: [
      ["Stateful stream processing", "Counts and joins need memory that survives restarts. Give state a lifetime, or keys that never return keep it growing."],
      ["Flink state backends", "Heap state is quick but bounded by memory and garbage collection. RocksDB holds far more on disk, paying to serialise each access."],
      ["Checkpointing", "Barriers flow with the data so all operators snapshot a consistent point. If checkpoints take longer than their interval, the job is in trouble."],
      ["Exactly-once boundaries", "Checkpoints make internal state exact. The output is exact only if the sink is transactional or idempotent, because records are replayed after a crash."],
      ["Replay and recovery", "Restore the last checkpoint and rewind the source to the matching offset. The source must keep data longer than your longest outage."],
      ["Backfills", "Reprocess old data beside the live job and switch when it catches up. Lookups to today's reference data can give wrong historical answers."],
    ] },
    { name: "Order and flow", topics: [
      ["Partition ordering", "Order holds within a partition only. Repartitioning by another key mixes streams, so rely on event time and not arrival order."],
      ["Backpressure", "A slow operator fills its buffers and slows everything upstream to the source. Look for the first operator that is not blocked but busy."],
      ["Consumer lag", "Lag in seconds says more than lag in messages. Steady lag is a delay; growing lag means you will never catch up at this rate."],
      ["Hot key mitigation", "Add a random suffix, aggregate each part, then combine by the real key. It works for sums, not for operations needing strict order."],
    ] },
    { name: "Results", topics: [
      ["Stream joins", "Both sides are buffered for a time window, because a match may come later. Joining to a table needs the row version valid at event time."],
      ["Real-time aggregation", "Pre-aggregate before the shuffle to cut traffic. Averages must travel as a sum and a count, since averages cannot be merged."],
      ["Approximate aggregation with sketches", "HyperLogLog counts distinct items within about 1% to 2% in a few kilobytes, and sketches from different partitions merge cleanly."],
      ["Online feature computation", "Compute model features from live events with the same definitions used in training. Using data from after the prediction moment inflates offline scores."],
      ["Materialised views and streaming SQL", "A query's result is updated as rows change instead of recomputed. Updates must include retractions, or a corrected row counts twice."],
      ["Lambda versus Kappa architecture", "Lambda runs batch and stream code for the same result, and they drift apart. Kappa keeps one stream path and replays the log to recompute."],
    ] },
  ],
} satisfies Area;
