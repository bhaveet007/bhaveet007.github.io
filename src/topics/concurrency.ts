import type { Area } from "./types";
export default {
  slug: "concurrency", title: "Concurrency", rail: "dist",
  intro: "When two things happen at once, code that is correct line by line can still be wrong. The bugs hide in orderings that tests rarely produce.",
  demo: "own",
  groups: [
    { name: "What goes wrong", topics: [
      ["Concurrency versus parallelism", "Concurrency is structuring work so tasks can overlap, even on one core. Parallelism is actually running them at the same instant."],
      ["Critical sections", "Only one thread may be inside at a time. Keep it short, and never make a network call while holding the lock."],
      ["Atomicity, visibility, ordering", "These are three separate guarantees. A write can be atomic yet unseen by another core, or seen before an earlier write."],
      ["Race conditions", "The result depends on timing, as when checking a balance and then debiting it. Locking each step separately does not fix the gap between them."],
      ["Deadlocks and livelocks", "In a deadlock everyone waits. In a livelock everyone keeps moving but politely backs off forever, and random delays usually break it."],
      ["Dining philosophers", "If everyone takes the left fork first, all wait for the right one. Numbering the forks and taking the lower first prevents the cycle."],
      ["False sharing", "Two threads updating different variables on one cache line keep taking it from each other. Padding or per-thread counters fix the slowdown."],
    ] },
    { name: "Locks and atomics", topics: [
      ["Lock granularity", "One big lock is simple and slow under load. Many small locks allow parallel work but make deadlocks and broken invariants easier."],
      ["Readers-writer problem", "Many may read or one may write. If readers always win, a writer can wait forever, so fair versions queue new readers behind it."],
      ["Compare-and-swap", "Write the new value only if the old one is unchanged, otherwise read again and retry. Under heavy contention the retries waste CPU."],
      ["ABA problem", "A value can change from A to B and back, so compare-and-swap sees no difference. A version counter beside the pointer reveals it."],
      ["Lock-free and wait-free concepts", "Lock-free means some thread always makes progress. Wait-free means every thread finishes in bounded steps, which is stronger and usually costs more."],
      ["Memory barriers", "Compilers and processors reorder memory operations. A release store paired with an acquire load makes everything written before visible after."],
      ["Read-copy-update (RCU)", "Readers take no lock while a writer publishes a new copy. The old one is freed only after every earlier reader has finished."],
      ["Software transactional memory concept", "Memory changes run as a transaction that retries on conflict. It composes better than locks, but side effects such as sending email cannot be retried."],
      ["Optimistic locking in applications", "Store a version with each row and update only if it matches. When no row changes, someone else got there first."],
    ] },
    { name: "Organising concurrent work", topics: [
      ["Thread pools and work stealing", "Idle workers take tasks from the far end of a busy worker's queue. Blocking inside a small pool can leave no thread to unblock it."],
      ["Actor model", "Each actor owns its state and handles one message at a time, so no locks are needed. Mailboxes still need limits to avoid filling memory."],
      ["Structured concurrency", "Child tasks cannot outlive the block that started them, so errors and cancellation travel clearly and nothing is left running unnoticed."],
      ["Amdahl's law and Little's law", "If 5% of work is serial, speedup never passes 20 times. Little's law says the number in progress equals arrival rate times time spent."],
    ] },
    { name: "Across machines", topics: [
      ["Distributed concurrency", "A lock service lease can expire while its holder is paused. A fencing token lets storage reject the old holder's late write."],
      ["Idempotency and duplicate execution", "Record a request key in the same transaction as its effect, so that a retry returns the first result instead of repeating the work."],
      ["Exactly-once claims and practical limits", "A sender cannot tell a lost request from a lost reply. Practical systems deliver at least once and make the effect happen once."],
    ] },
  ],
} satisfies Area;
