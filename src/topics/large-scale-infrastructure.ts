import type { Area } from "./types";

export default {
  slug: "large-scale-infrastructure", title: "Large-scale infrastructure", rail: "dist",
  intro: "With thousands of machines, something is always broken. Software has to place work, roll out changes and absorb failures without a person watching each server.",
  demo: { href: "/builds/cluster-scheduler", label: "Run the scheduler" },
  groups: [
    { name: "Global shape", topics: [
      ["Global service architecture", "Send users to a nearby region, keep most requests inside it, and limit global dependencies. One global service can still take everything down."],
      ["Multi-region replication", "Synchronous copies lose nothing but add a cross-region round trip to each write. Asynchronous copies are quick and can lose the last moments."],
      ["Cell and shard architecture", "Cap the size of each cell and add more cells to grow. Then you can load test a full-size cell before customers do."],
      ["Edge infrastructure", "Terminate TLS and cache near users to save round trips. Many small sites have little spare capacity and are slower to update."],
      ["Data centre failure domains", "Racks, power feeds and switches fail as units. Replicas in one rack count as one copy when its switch dies."],
      ["Maglev load balancing", "Every balancer computes the same table from a consistent hash, so packets of a connection reach the same backend even through another balancer."],
      ["Service mesh concepts", "Proxies handle mutual TLS, retries and metrics outside the app. The mesh adds latency and a control plane that must itself be reliable."],
    ] },
    { name: "Scheduling", topics: [
      ["Borg and Kubernetes style scheduling concepts", "Filter out machines that cannot run the task, score the rest and pick the best. People declare what they want, not where."],
      ["Workload placement", "Spreading replicas survives failures; packing them saves money and keeps talkative services close. Constraints that are too strict leave work unplaced."],
      ["Autoscaling and bin packing", "Pack by the scarcest resource. A node full on memory with idle CPU leaves stranded capacity that no pod can use."],
      ["Preemption and priority classes", "Urgent work can evict lower-priority work. Evicted jobs need checkpoints, and limits stop everybody from declaring themselves urgent."],
      ["Omega and multi-scheduler design", "Several schedulers work from shared state and commit optimistically, retrying on conflict. It avoids one slow scheduler blocking the others."],
      ["Energy and carbon-aware placement", "Move flexible batch work to hours or regions with cleaner power. Latency-bound services and data location limit what can move."],
    ] },
    { name: "Sharing machines", topics: [
      ["Resource isolation and quotas", "Going over a CPU limit throttles; going over a memory limit kills. Quotas also stop one team from claiming the whole cluster."],
      ["Cluster capacity management", "Overcommit because requests exceed real use, but keep headroom for a failed zone. New hardware takes months to arrive."],
      ["Live migration", "Copy a running machine's memory, then pause briefly to move the last changes. Workloads that dirty memory quickly may never catch up."],
    ] },
    { name: "Controlling the fleet", topics: [
      ["Control plane reliability", "Running workloads must survive a control plane outage. Protect it from its own clients, whose mass reconnects can flood it."],
      ["Kubernetes operators and reconciliation loops", "Compare desired with actual state and act on the difference, repeatedly. Acting on state, not events, means a missed event does no lasting harm."],
      ["Fleet management", "Machines are rebuilt from images, not repaired by hand. Drift detection finds the ones somebody changed in a hurry."],
      ["Rollout orchestration", "Go in waves from small to large, wait between them and halt on bad health. Configuration needs the same care as code."],
      ["Multi-cluster and federation", "More clusters mean smaller blast radius and safer upgrades. You then need shared identity, discovery and policy across them."],
      ["Graceful fleet degradation", "When capacity drops, shed batch work first, then optional features. The order should be agreed and tested before it is needed."],
    ] },
  ],
} satisfies Area;
