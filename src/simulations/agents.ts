export type Agent = { id: string; name: string; does: string; input: string; output: string; tokens: number; gates: string[] };
/** Agent roles in the order they run. Gate names are illustrative: the real ones are internal. */
export const AGENTS: Agent[] = [
  { id: "plan", name: "Planning", does: "Turns a requirement into tasks and asks about anything unclear.", input: "Requirement, linked tickets", output: "Task list, open questions", tokens: 9000, gates: ["Requirement is clear", "Scope is agreed"] },
  { id: "arch", name: "Architecture", does: "Proposes which services change and how data moves between them.", input: "Tasks, service map", output: "Design outline", tokens: 16000, gates: ["Fits the architecture"] },
  { id: "design", name: "Design review", does: "Checks contracts, data ownership and failure cases before any code exists.", input: "Design outline, API specs", output: "Approved design, or changes", tokens: 12000, gates: ["API contract", "Data model"] },
  { id: "dev", name: "Development", does: "Writes the change in small commits that follow the repository's conventions.", input: "Approved design, related files", output: "Branch with commits", tokens: 42000, gates: [] },
  { id: "review", name: "Code review", does: "Reads the diff for correctness, clarity and risk.", input: "Diff, design, conventions", output: "Comments, or approval", tokens: 18000, gates: ["Code standards", "Correctness"] },
  { id: "test", name: "Testing", does: "Adds missing cases and runs the suite against the change.", input: "Diff, API collection", output: "Test report", tokens: 15000, gates: ["Unit tests", "Regression tests"] },
  { id: "sec", name: "Security review", does: "Looks for exposed secrets, unsafe input and missing authorisation.", input: "Diff, dependency list", output: "Findings", tokens: 11000, gates: ["Security"] },
  { id: "release", name: "Release", does: "Prepares notes and a rollback plan, then waits for a person to approve.", input: "Approved change, reports", output: "Release candidate", tokens: 6000, gates: ["Human sign-off"] },
];
export const GATES = AGENTS.flatMap((a) => a.gates.map((name) => ({ name, agent: a.id })));
export type RunFrame = { agent: string; passed: number; failed: string | null; tokens: number; note: string };
/** Share of an agent's context that a local cache can serve again. Illustrative. */
export const REUSE = 0.7;

export function run(defect: boolean, cache: boolean): RunFrame[] {
  const frames: RunFrame[] = [];
  let passed = 0, tokens = 0;
  const visit = (i: number, redo = false) => {
    const a = AGENTS[i];
    tokens += Math.round(a.tokens * (redo ? 0.5 : 1) * (cache ? 1 - REUSE : 1));
    if (a.id === "review" && defect && !redo) {
      passed++;
      frames.push({ agent: a.id, passed, failed: "Correctness", tokens, note: "Code review found the defect. The change goes back to development with the comment attached." });
      visit(3, true); passed--; visit(4, true); return;
    }
    passed += a.gates.length;
    frames.push({ agent: a.id, passed, failed: null, tokens, note: redo ? (a.id === "dev" ? "Development fixes the defect." : "Code review passes on the second look.") : a.gates.length ? `${a.name} passed: ${a.gates.join(", ").toLowerCase()}.` : `${a.name} finished. Its work is checked by the next agent.` });
  };
  AGENTS.forEach((_, i) => visit(i));
  return frames;
}

export type GNode = { id: string; kind: "Ticket" | "Requirement" | "API" | "File" | "Pull request"; label: string; row: number };
export const KINDS: GNode["kind"][] = ["Ticket", "Requirement", "API", "File", "Pull request"];
export const NODES: GNode[] = [
  { id: "t1", kind: "Ticket", label: "PAY-101", row: 0 }, { id: "t2", kind: "Ticket", label: "PAY-102", row: 2 },
  { id: "r1", kind: "Requirement", label: "Retry safely", row: 0 }, { id: "r2", kind: "Requirement", label: "Show status", row: 2 },
  { id: "a1", kind: "API", label: "POST /transfers", row: 0 }, { id: "a2", kind: "API", label: "GET /transfers", row: 2 },
  { id: "f1", kind: "File", label: "transfer.go", row: 0 }, { id: "f2", kind: "File", label: "store.go", row: 1 }, { id: "f3", kind: "File", label: "status.ts", row: 2 },
  { id: "p1", kind: "Pull request", label: "PR 41", row: 0 }, { id: "p2", kind: "Pull request", label: "PR 42", row: 2 },
];
export const EDGES: [string, string][] = [["t1", "r1"], ["t2", "r2"], ["r1", "a1"], ["r2", "a2"], ["a1", "f1"], ["a1", "f2"], ["a2", "f2"], ["a2", "f3"], ["f1", "p1"], ["f2", "p1"], ["f3", "p2"]];
/** Everything downstream of a node, plus what led to it: the context an agent needs before touching it. */
export function related(id: string): Set<string> {
  const walk = (from: 0 | 1) => { const seen = new Set([id]); for (const n of seen) for (const e of EDGES) if (e[from] === n) seen.add(e[1 - from]); return seen; };
  return new Set([...walk(0), ...walk(1)]);
}
