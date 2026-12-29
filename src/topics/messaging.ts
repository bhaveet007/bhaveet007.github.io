import type { Area } from "./types";

export default {
  slug: "messaging", title: "Messaging and events", rail: "dist",
  intro: "Messages let services work at their own pace and survive each other's downtime. The cost is that order, repeats and failures become your job to handle.",
  demo: { href: "/#kafka", label: "Run the Kafka lab" },
  groups: [
    { name: "Choosing a channel", topics: [
      ["Queues versus pub/sub versus event logs", "A queue gives each message to one worker, pub/sub copies it to every subscriber, and a log keeps it for re-reading."],
      ["Pulsar, RabbitMQ and SQS compared", "RabbitMQ offers rich routing, SQS removes the servers, and Pulsar separates brokers from storage. The choice often follows replay and operating needs."],
      ["Google Pub/Sub semantics", "At-least-once by default with per-message acknowledgement deadlines. Ordering keys and exactly-once pull delivery are options, each with throughput or region limits."],
      ["Claim check pattern", "Put the large payload in object storage and send only a reference. The file must outlive the longest retry or replay."],
      ["Priority and delayed queues", "Separate queues per priority beat one sorted queue, but reserve some workers for low priority or it may never run."],
    ] },
    { name: "Inside Kafka", topics: [
      ["Kafka architecture with brokers, partitions, replicas and ISR", "Each partition has a leader and followers. With acks=all, a write counts once every in-sync replica has it, so set min.insync.replicas above one."],
      ["Kafka KRaft mode", "Brokers keep cluster metadata in an internal Raft log instead of ZooKeeper, which makes controller failover quicker and allows more partitions."],
      ["Producers, consumers and consumer groups", "Each partition is read by one consumer in a group, so consumers beyond the partition count sit idle."],
      ["Offsets and commits", "Commit after processing and a crash repeats work; commit before and a crash loses it. Most systems choose repeats and deduplicate."],
      ["Rebalancing", "When members join or leave, partitions move and work can pause. Cooperative rebalancing moves only what must move; slow processing can trigger it by accident."],
      ["Retention and compaction", "Retention deletes by age or size. Compaction keeps at least the latest record per key, and a null value marks a key for deletion."],
      ["Transactional producers and idempotent producers", "Idempotent producers let the broker drop duplicate retries by sequence number. Transactions add atomic writes across partitions, including consumed offsets."],
      ["Consumer lag autoscaling", "Scale on lag divided by processing rate, meaning time to catch up, not raw count. Going beyond the partition count gains nothing."],
    ] },
    { name: "Order and delivery", topics: [
      ["Ordering guarantees", "Order holds within one partition, not across a topic. Retrying a failed message through another topic also gives up its place in line."],
      ["Partition keys", "Key by the thing whose events must stay in order, such as an account. A very busy key overloads one partition."],
      ["Delivery semantics", "At-most-once can lose, at-least-once can repeat. Exactly-once needs the broker and the effect to commit together."],
      ["Exactly-once processing boundaries", "Kafka transactions cover reading, processing and writing within Kafka. An email or an external API call is outside and still needs its own idempotency."],
      ["Backpressure", "A log absorbs bursts because consumers pull at their own speed. The limit is retention: fall too far behind and data is deleted unread."],
    ] },
    { name: "Failure handling", topics: [
      ["Retry topics and dead-letter queues", "Move failures to delayed retry topics, then to a dead-letter queue. A dead-letter queue nobody watches is just slow data loss."],
      ["Poison messages", "A message that always fails blocks its partition if retried in place. Cap the attempts and set it aside with the error attached."],
      ["Dual-write problem", "Writing to a database and then a broker can fail in between, leaving them disagreeing. No order of the two calls fixes it."],
      ["Transactional outbox", "Save the event in the same database transaction as the change, then relay it. The relay may send twice, so consumers must deduplicate."],
      ["Inbox and deduplication", "Record the message ID in the same transaction as its effect. A repeat then hits the unique constraint and changes nothing."],
      ["Replay and reprocessing", "Resetting offsets rebuilds state after a bug fix. Switch off side effects such as emails first, or customers receive them again."],
    ] },
    { name: "Event design and stream basics", topics: [
      ["Schema Registry and schema evolution", "Producers register schemas and incompatible changes are refused. Adding a field with a default is safe; renaming one usually is not."],
      ["Event versioning", "Old events stay in the log for years, so either keep readers for each version or upcast old shapes to new on read."],
      ["Event sourcing", "Store the changes and derive the current state. You gain full history, and pay with snapshots, versioned events and harder deletion of personal data."],
      ["CQRS", "Separate the write model from read models built for queries. Readers may briefly miss their own writes, so the interface must allow for it."],
      ["Stream processing and windowing", "Endless streams need boundaries to be totalled. Windows group events by time, and choosing event time makes replays give the same answer."],
      ["Watermarks and late events", "A watermark claims no earlier events are expected. Late ones need a rule: drop, correct the earlier result, or send aside."],
    ] },
  ],
} satisfies Area;
