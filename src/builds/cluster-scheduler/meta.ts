import type { BuildMeta } from "../types";
export default {
  slug: "cluster-scheduler", name: "Keeping services running when machines fail", rail: "dist",
  problem: "Badly placed workloads waste money, and when too many copies of one service share a rack, one power cut takes most of that service down.",
  summary: "A small cluster manager in the style of Kubernetes. You state how many copies of each service you want, and control loops keep making it true through machine failures, traffic spikes and bad releases. Three clusters run side by side on the same events, so you can compare what each placement strategy costs and what it saves.",
  tryThis: [
    "Press Healthy start, cut power to rack A1, and compare the worst second under each strategy.",
    "Drain a machine. Copies leave one at a time, so every service keeps enough of them running.",
    "Release a broken version of checkout. It stops at one copy and rolls back by itself.",
    "Raise traffic to 3x. New machines are bought, reports give way to checkout, and one team runs into its quota.",
  ],
  decisions: [
    ["Loops that compare, not scripts that run", "Each controller looks at what exists, compares it with what is wanted, and takes one small step. If it misses a step or restarts, the next pass still ends in the right place."],
    ["Filter first, then score", "Hard rules such as room and rack limits remove machines. Preferences only rank what is left, so a high score can never break a rule."],
    ["Stop traffic early, move work late", "A silent machine stops getting requests after two seconds, but its work moves only after eight. Short network blips then cost nothing."],
    ["Recover at a steady pace", "Only three workloads are placed each second. A lost rack is refilled a little slower, and the machines that survive are not swamped."],
    ["Pause when most machines go silent", "If over half the cluster disappears at once, the fault is more likely to be the control plane's own network. Moving everything would make it worse."],
  ],
  limits: [
    "Machines, traffic and prices are simulated in one browser tab. No containers are started.",
    "All controllers share one copy of the state. A real cluster needs a replicated store, and its controllers can see old data.",
    "Preemption here never breaks a disruption budget. Kubernetes only tries not to.",
    "Workloads stop at once. A real cluster gives them time to finish open requests.",
    "Memory is only reserved. Running out of it at run time is not modelled.",
  ],
  topics: ["Cluster scheduler (Borg-like)", "Borg/Kubernetes-style scheduling concepts", "Workload placement", "Autoscaling and bin packing", "Preemption and priority classes", "Kubernetes operators and reconciliation loops", "Data centre failure domains", "Resource isolation and quotas", "Rollout orchestration", "Requests, limits and quality of service", "Horizontal, vertical and cluster autoscaling", "Progressive delivery", "Health checks and readiness", "Failure detectors", "Correlated failure and blast radius", "Multi-zone and multi-region resilience", "FinOps and cost control"],
  excerpt: `/** The cheapest set of strictly less important workloads whose removal makes room, or null. */
export function victims(s: State, name: ServiceName, n: Node): Pod[] | null {
  if (refuse(s, name, n, true)) return null;
  const spec = SERVICES[name], used = usage(s, n.id), cap = MACHINES[n.machine], spare = new Map<ServiceName, number>(), out: Pod[] = [];
  const fits = () => used.cpu + spec.cpu <= cap.cpu && used.mem + spec.mem <= cap.mem;
  for (const p of s.pods.filter((o) => o.node === n.id && specOf(o).priority < spec.priority).sort((a, b) => specOf(a).priority - specOf(b).priority || b.boundAt - a.boundAt)) {
    if (fits()) break;
    const left = spare.get(p.service) ?? readyOf(s, p.service) - floorOf(s, p.service);
    if (p.phase === "ready") { if (left < 1) continue; spare.set(p.service, left - 1); }
    out.push(p); used.cpu -= specOf(p).cpu; used.mem -= specOf(p).mem;
  }
  return fits() ? out : null;
}`,
} satisfies BuildMeta;
