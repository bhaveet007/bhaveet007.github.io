import type { Area } from "./types";

export default {
  slug: "observability", title: "Observability", rail: "traffic",
  intro: "You cannot fix what you cannot see. Good signals tell you that users are hurting, then help you find out why, without waking people for nothing.",
  demo: "own",
  groups: [
    { name: "Signals", topics: [
      ["Structured logs", "Write fields, not sentences, so logs can be filtered by order or tenant. Keep field names the same across services and leave out secrets."],
      ["Metrics and cardinality", "Every distinct label combination is a separate time series. A user ID as a label can multiply storage and bring the system down."],
      ["Distributed tracing", "Spans show where one request spent its time across services. A queue or thread pool that drops the context cuts the trace in two."],
      ["Correlation and trace IDs", "Create the ID at the edge, pass it on every call and message, and log it, so one search finds the whole story."],
      ["Histograms and percentiles", "Averages hide slow requests. Percentiles cannot be averaged across servers, but histogram buckets can be added and the percentile computed afterwards."],
      ["Profiling", "Shows which functions use the CPU or memory. Wall-clock profiles are needed to see time spent waiting on locks and network."],
      ["Continuous profiling", "Low-rate sampling across the fleet all the time, so you can compare before and after a deploy instead of reproducing the problem."],
      ["eBPF observability", "Small verified programs run in the kernel and watch system calls and network traffic without changing the app. They see little of business meaning."],
    ] },
    { name: "Collecting at scale", topics: [
      ["OpenTelemetry", "One vendor-neutral set of APIs and a wire protocol for traces, metrics and logs, so changing backend does not mean re-instrumenting code."],
      ["Exemplars and trace sampling", "Deciding at the end of a trace lets you keep errors and slow ones, at the cost of buffering. Exemplars link a metric to one trace."],
      ["Monarch and Prometheus architecture", "Prometheus pulls metrics and stores them locally per server. Monarch receives pushed data in regional zones and queries globally."],
      ["Log cost control", "Sample repeated successes, keep all errors, drop debug lines at the source and set retention by value, not one rule for everything."],
      ["Cost attribution", "Tag resources by team and service so spend has an owner. Shared clusters need an agreed rule for splitting idle capacity."],
    ] },
    { name: "What to measure", topics: [
      ["RED and USE methods", "For services watch rate, errors and duration. For resources watch utilisation, saturation and errors. Use the first to notice and the second to explain."],
      ["Golden signals", "Latency, traffic, errors and saturation. Measure failed requests' latency separately, because fast failures make the average look better."],
      ["Synthetic monitoring", "Scripted checks run even when no users are active and catch DNS or certificate faults. They cover only the paths you thought of."],
      ["Deployment health", "Compare the new version with the old at the same moment, not with last week, and mark deploys on every chart."],
      ["Capacity planning", "Find the load at which latency bends, then keep room for peak growth plus the loss of a zone."],
      ["DORA metrics", "Deployment frequency, lead time, change failure rate and recovery time. Watch them together, since pushing one alone invites gaming."],
    ] },
    { name: "Alerting", topics: [
      ["Dashboards and alert design", "Page on symptoms users feel, not on causes such as high CPU. A dashboard should answer a question in a few charts."],
      ["Alert fatigue", "If most pages need no action, people start ignoring all of them. Delete or downgrade any alert nobody acted on."],
      ["SLO-based alerting", "Alert on how quickly the error budget is being spent, so a tiny blip stays quiet and a real burn wakes someone."],
      ["Multi-window burn-rate alerts", "A long window proves the problem matters and a short one proves it is still happening, so alerts stop soon after recovery."],
    ] },
    { name: "People and process", topics: [
      ["Runbooks", "Start from the alert, give the checks and the safe actions in order, and update it after each use. Automate steps that never vary."],
      ["On-call and escalation", "Define who is next and after how many minutes. A rotation too small to rest people will lose them."],
      ["Incident command", "One person coordinates and does not debug. Separate roles for fixing and communicating stop everyone doing the same thing."],
      ["Operational readiness reviews", "Before launch check alerts, rollback, capacity, backups and ownership. It is cheapest to find a missing rollback while there are no users."],
    ] },
  ],
} satisfies Area;
