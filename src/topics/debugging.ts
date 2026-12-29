import type { Area } from "./types";
export default {
  slug: "debugging", title: "Debugging", rail: "traffic",
  intro: "Debugging is a search. Every good step cuts the space of possible causes, and every guess that is not checked puts it back.",
  demo: "own",
  groups: [
    { name: "Method", topics: [
      ["Reproduce, isolate, hypothesise, test, verify", "Change one thing at a time and predict the result first. A fix is verified only when removing it brings the fault back."],
      ["Five whys and causal analysis", "Asking why repeatedly finds one chain, but incidents usually have several causes. Branch at each step and avoid stopping at a person."],
      ["Distinguish trigger, contributing factor, and root cause", "A deploy may trigger a failure that a missing timeout made possible. Fixing only the trigger leaves the system ready to fail again."],
      ["Incident timelines", "Write down what was seen, done and believed, with times in one zone. The gaps between fault, alert and action show what to improve."],
      ["USE method walkthrough", "For each resource check utilisation, saturation and errors. A disk at 60% average can still have a queue, so look at saturation too."],
    ] },
    { name: "Evidence", topics: [
      ["Logs, metrics, traces, profiles, dumps", "Metrics show that something changed, traces show where, and logs, profiles and dumps show why. Start wide and then narrow."],
      ["Stack traces and core dumps", "The top frame is where it failed, not always where it went wrong. A core dump keeps the memory, so keep matching debug symbols."],
      ["eBPF tooling", "Small verified programs run inside the kernel and can trace system calls or latency on a live host, usually with little overhead."],
      ["strace, perf and tcpdump", "strace shows system calls but slows the process heavily. perf samples cheaply, and tcpdump settles arguments about what was really sent."],
    ] },
    { name: "Performance faults", topics: [
      ["Latency decomposition", "Split a slow request into queueing, computing and waiting on each dependency. Work on the largest part, because the rest cannot matter much."],
      ["Tail latency investigation", "Compare slow requests with normal ones instead of studying the average. Look for what they share, such as one host, tenant or cache miss."],
      ["CPU saturation", "High CPU may be useful work, spinning or garbage collection, and a profile separates them. In containers, check throttling even when averages look low."],
      ["Memory leak investigation", "Memory that keeps growing after each collection suggests a leak. Compare two heap snapshots and follow what still holds the growing objects."],
      ["Database query plans", "Find where estimated and actual row counts part ways. One wrong estimate can make the planner choose a nested loop over millions of rows."],
    ] },
    { name: "Hard to catch faults", topics: [
      ["Race and deadlock diagnosis", "For a deadlock, dump all threads and look for a cycle of waits. For a race, use a detector, as added logging changes timing."],
      ["Heisenbugs and time-related bugs", "Faults that vanish when observed often depend on timing or uninitialised memory. Record and replay, or control the clock and the seed."],
      ["Network packet and DNS troubleshooting", "Check name, route, port, TLS and then HTTP, in that order. Capture at both ends, since a packet sent may never arrive."],
      ["Dependency failure analysis", "A slow dependency is often worse than a dead one, because callers' threads fill up waiting. Compare both sides' view of the same request."],
      ["Debugging Kubernetes workloads", "Read events and the previous container's logs first. Exit code 137 means the process was killed, often for exceeding its memory limit."],
    ] },
  ],
} satisfies Area;
