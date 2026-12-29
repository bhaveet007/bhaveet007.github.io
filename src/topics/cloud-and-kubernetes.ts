import type { Area } from "./types";
export default {
  slug: "cloud-and-kubernetes", title: "Cloud, Docker and Kubernetes", rail: "dist",
  intro: "These tools package software, keep it running and rent the machines under it. The useful knowledge is what they do when something fails or fills up.",
  demo: "own",
  groups: [
    { name: "Containers", topics: [
      ["Docker images, layers and caching", "A changed step rebuilds every step after it, so copy the dependency list and install before copying source code that changes often."],
      ["Multi-stage builds and distroless images", "Compile in one stage and copy only the result into a small final image. With no shell inside, debugging needs a separate debug container."],
      ["Container networking", "Each container gets its own network namespace joined by a virtual link. Inside it, localhost means the container and not the host."],
      ["Container security and rootless", "Root in a container shares the host's kernel. Run as an ordinary user, drop capabilities and make the file system read-only."],
    ] },
    { name: "Kubernetes workloads", topics: [
      ["Control plane: API server, etcd, scheduler, controllers", "Controllers keep comparing the wanted state with the real one and act on the difference. If the control plane stops, running pods carry on."],
      ["Pods, Deployments, StatefulSets, DaemonSets", "Deployments treat pods as interchangeable, StatefulSets give stable names and disks, and DaemonSets run one pod on each matching node."],
      ["Requests, limits and quality of service", "Requests decide where a pod fits and limits cap its use. Too much memory kills the container, while too much CPU only slows it."],
      ["Horizontal, vertical and cluster autoscaling", "Add pods, resize pods or add nodes. New nodes take minutes, so keep spare room for sudden traffic and avoid two scalers on one metric."],
      ["Probes and graceful termination", "Readiness removes a pod from traffic and liveness restarts it. A liveness check that tests the database can restart every pod in an outage."],
      ["Pod disruption budgets", "They limit how many pods planned work such as node upgrades may remove at once. They cannot prevent a crash or a lost machine."],
    ] },
    { name: "Kubernetes networking and control", topics: [
      ["Services, Ingress and Gateway API", "A Service gives changing pods one stable address, and Ingress routes HTTP from outside. Gateway API splits those duties between platform and application teams."],
      ["Network policies", "By default all pods can talk to each other. Policies restrict that, but only if the installed network plugin enforces them."],
      ["ConfigMaps, Secrets and RBAC", "Secrets are only base64 encoded unless encryption at rest is turned on. Anyone who can create pods in a namespace can usually read them."],
      ["Operators and CRDs", "A custom resource describes something like a database, and its operator does the running. You then depend on the quality of that operator."],
    ] },
    { name: "Google Cloud compute and data", topics: [
      ["GKE and Autopilot", "Standard mode gives control over nodes. Autopilot manages them and charges for what pods request, with limits on privileged workloads."],
      ["Cloud Run and Cloud Functions", "Containers or functions scale with requests, down to zero. Cold starts and the number of database connections are the points to plan for."],
      ["Spanner", "A relational database with strong consistency across regions. Keys that always increase send every insert to one place, so spread them."],
      ["Bigtable", "Very large sorted table with a single index, the row key. Design that key for your reads, and avoid starting it with a timestamp."],
      ["BigQuery", "On-demand queries are priced by data scanned, not rows returned. Partition, cluster and avoid SELECT *, since LIMIT usually does not cut the cost."],
      ["Pub/Sub", "Messages are delivered at least once by default and unordered unless an ordering key is set. Extend the deadline for slow work or it comes again."],
      ["Dataflow", "Runs Apache Beam pipelines over batches or streams. Watermarks estimate when a time window is complete, and late data needs its own rule."],
    ] },
    { name: "Google Cloud network and access", topics: [
      ["Cloud Load Balancing and CDN", "One global address takes users in at a nearby edge. Health checks come from Google's ranges, so the firewall must allow them."],
      ["IAM and Workload Identity", "Permissions granted on a folder flow down to its projects. Workload identity gives pods short-lived credentials, so no key files are needed."],
      ["VPC and Private Service Connect", "Google's VPC networks are global with regional subnets. Private Service Connect exposes one service privately without joining whole networks."],
    ] },
    { name: "Delivery and cost", topics: [
      ["Terraform and infrastructure as code", "The state file maps code to real resources and may contain secrets. Lock it, store it remotely and read every plan for replacements."],
      ["GitOps with Argo CD", "The cluster pulls its wanted state from Git and corrects drift. An emergency manual fix is undone unless it is committed as well."],
      ["CI/CD pipeline design", "Build once and promote the same artefact through each environment. Rebuilding per environment means you never released what you tested."],
      ["Progressive delivery", "Release to a few users, compare error rates and latency, then widen. It needs enough traffic to tell a real problem from noise."],
      ["FinOps and cost control", "Label every resource with an owner, or nobody acts on the bill. Idle capacity, network egress and log volume are common surprises."],
    ] },
  ],
} satisfies Area;
