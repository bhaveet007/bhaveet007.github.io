import type { Area } from "./types";
export default {
  slug: "papers-and-books", title: "Papers and books", rail: "dist",
  intro: "Many ideas behind today's systems were first explained in a short list of papers and books. Each note gives the central idea in plain words.",
  demo: "own",
  groups: [
    { name: "Google: storage and data", topics: [
      ["The Google File System (2003)", "Expect machines to fail and files to be huge. One master holds metadata only, while data flows directly between clients and storage servers."],
      ["MapReduce (2004)", "Express a job as map and reduce functions without side effects, and the framework handles splitting, moving data and rerunning failed pieces."],
      ["Bigtable (2006)", "A sparse, sorted map split into tablets by row range, built on shared files. Row key order is the main tool for performance."],
      ["Percolator (2010)", "Update a huge index in small steps instead of rebuilding it, using multi-row transactions whose locks live beside the data."],
      ["Spanner (2012)", "If clocks report how wrong they may be, a commit can wait out that doubt and give transactions a true global order."],
      ["F1 (2013)", "Shows an advertising database moving to SQL over Spanner. It accepts higher commit latency and hides it with batching, parallel reads and nested tables."],
      ["Dataflow model (2015)", "Unordered, endless data needs four separate choices: what to compute, over which event times, when to emit and how to refine results."],
    ] },
    { name: "Google: running services", topics: [
      ["Chubby lock service (2006)", "Most teams want a simple lock and a small reliable file, not a consensus library. Coarse locks held for long keep the service lightly loaded."],
      ["Dapper tracing (2010)", "Pass an ID through shared libraries so every service is traced without code changes, and sample a small fraction to keep it cheap."],
      ["The Tail at Scale (2013)", "When a request touches a hundred servers, rare slowness becomes common. Send a second copy after a short wait and use whichever answers first."],
      ["Borg (2015)", "Running long services and batch jobs on the same machines raises utilisation. Priorities and limits let batch work give way when needed."],
      ["Maglev (2016)", "Load balancers on ordinary machines share traffic evenly, and a special hash keeps most connections on the same server when the set changes."],
      ["Zanzibar (2019)", "Store permissions as relationships between objects and users, and use tokens so a check never relies on data older than the content."],
      ["Monarch (2020)", "Keep monitoring data in memory near where it is produced, and push queries out to regions, so alerts survive failures elsewhere."],
    ] },
    { name: "Distributed systems papers", topics: [
      ["Time, Clocks and the Ordering of Events (1978)", "Without a shared clock, order comes from messages: a send precedes its receipt. Events with no such chain between them are concurrent."],
      ["Amazon Dynamo (2007)", "A shopping cart should always accept writes. Let copies diverge during failures, track versions with vector clocks and merge them on read."],
      ["Raft (2014)", "Consensus becomes easier to understand when split into electing a leader, copying its log and proving that committed entries are never lost."],
      ["Kafka: a distributed messaging system for log processing (2011)", "Treat messaging as an append-only log. Consumers track their own position, so the broker stays simple and old data can be read again."],
      ["Memcache at Facebook (2013)", "Running a cache at great scale is mostly about misses: leases stop stale writes and stampedes, and regional pools limit repeated data."],
      ["Metastable Failures in Distributed Systems (2021)", "Some overloads continue after their trigger has gone, because retries or cold caches sustain them. Recovery needs load to drop, not just the trigger fixed."],
    ] },
    { name: "Books on systems", topics: [
      ["Designing Data-Intensive Applications", "Databases, queues and streams are variations on a few ideas: logs, replication, partitioning and ordering. Compare tools by the guarantees they really give."],
      ["Database Internals: Alex Petrov", "Explains storage engines first, then distributed parts. Trees and log-structured designs are shown as different answers to the cost of updating disks."],
      ["Site Reliability Engineering (Google)", "Perfect reliability is the wrong target. An error budget turns the argument between speed and stability into a number both sides share."],
      ["The Site Reliability Workbook", "The practical companion: how to choose service level objectives, alert on the rate at which budget burns, and reduce repeated manual work."],
      ["Building Secure and Reliable Systems", "Security and reliability are both properties of the whole design and hard to add later. Plan for least privilege, recovery and understandable systems."],
      ["System design volumes by Alex Xu", "Two volumes of worked examples that move from requirements to rough estimates, a broad design and then the hardest component of each system."],
    ] },
    { name: "Books on engineering work", topics: [
      ["Software Engineering at Google", "Engineering is programming over time. Decisions about testing, dependencies and review look different when code must last for decades and many hands."],
      ["Staff Engineer: Will Larson", "Senior technical roles come in several shapes, and the work is mostly direction, sponsorship and choosing problems rather than writing the most code."],
      ["The Staff Engineer's Path: Tanya Reilly", "Rests on three pillars: seeing the big picture, carrying projects through ambiguity and raising the level of the people around you."],
      ["Algorithm problems by Gayle Laakmann McDowell", "A large set of short problems by data structure. The lasting lesson is to work an example, state the brute force, then remove repeated work."],
    ] },
  ],
} satisfies Area;
