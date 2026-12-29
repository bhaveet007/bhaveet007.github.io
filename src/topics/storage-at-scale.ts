import type { Area } from "./types";

export default {
  slug: "storage-at-scale", title: "Storage at scale", rail: "data",
  intro: "Disks fail daily in a large enough system. Storage at this size is about surviving that cheaply while keeping data quick to find and correctly ordered.",
  demo: "own",
  groups: [
    { name: "File and object stores", topics: [
      ["Distributed file systems", "Files are cut into large chunks on many servers, with a metadata service tracking them. Millions of tiny files strain the metadata first."],
      ["Colossus, the successor to GFS", "Google replaced the single GFS master with many metadata servers whose state sits in Bigtable, removing the main limit on file count."],
      ["Object and blob storage", "A flat map from key to immutable object over HTTP. Appending or renaming usually means writing a new copy."],
      ["Consistency of object stores", "Amazon S3 has given strong read-after-write consistency since late 2020. Concurrent writers still overwrite each other unless they use conditional writes."],
      ["Hot, warm and cold tiering", "Move ageing data to cheaper media. Cold tiers charge for retrieval and minimum duration, so a surprise full scan can be expensive."],
      ["Data locality", "Running compute beside the data saves network. Faster data centre networks have made it matter less than independent scaling in many systems."],
    ] },
    { name: "Surviving failures", topics: [
      ["Replication and consensus", "Copies protect data and consensus keeps them in one order. A majority of replicas must respond, so five survive two failures."],
      ["Erasure coding", "Split data into k pieces and add m parity pieces; any k rebuild it. Six plus three survives three losses at 1.5 times the size."],
      ["Backup and point-in-time recovery", "A base snapshot plus the write log restores any moment, such as just before a bad delete. Log gaps end the recoverable range."],
    ] },
    { name: "Inside a storage node", topics: [
      ["Log-structured storage", "Append everything and never edit in place, turning random writes into sequential ones. Old space must be reclaimed by cleaning later."],
      ["Compaction and LSM trees", "Writes land in memory and flush to sorted files that are merged later. Levelled merging favours reads; tiered merging favours writes."],
      ["Bloom filters", "About 10 bits per key answers definitely absent or probably present with around 1% false positives, saving most pointless disk reads."],
    ] },
    { name: "Spreading the data", topics: [
      ["Tablet and shard management", "Many more tablets than servers lets a failed server's load scatter across the rest. Too many tablets increases metadata and overhead."],
      ["Range partitioning", "Neighbouring keys stay together, so scans are cheap. Keys that always increase, such as timestamps, send every write to the last range."],
      ["Hotspot detection", "Track load by key range, not just per server. A busy range can be split, but a single busy key cannot."],
      ["Online rebalancing", "Copy in the background, catch up on new writes, then switch ownership briefly. Throttle the copy or it slows real traffic."],
    ] },
    { name: "Databases across machines", topics: [
      ["Bigtable-style wide-column storage", "A sorted map from row, column and time to value, atomic within one row. Row key design decides performance."],
      ["Spanner-style global relational databases", "SQL tables split into Paxos groups across regions, with transactions between them. Each write pays for a quorum round trip."],
      ["Global transactions and external consistency", "If one transaction finishes before another starts, its timestamp is earlier everywhere. Spanner gets this by waiting out clock uncertainty."],
      ["Disaggregated storage and compute", "Compute nodes hold no durable data, so each side scales alone and failover is quick. Every cache miss becomes a network read."],
      ["F1 and AlloyDB concepts", "F1 put distributed SQL on Spanner for Google's ads. AlloyDB keeps PostgreSQL on top and moves log processing into the storage layer."],
    ] },
  ],
} satisfies Area;
