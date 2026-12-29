"use client";
import { useMemo, useState } from "react";
import { Choice, Note, Stat } from "@/components/ui";
import { CASES, check } from "./shared-testing.ts";
type Id = keyof typeof CASES;
const IDS = Object.keys(CASES) as Id[];
export default function PropertyTest() {
  const [id, setId] = useState<Id>("runs"), [fixed, setFixed] = useState(false), [seed, setSeed] = useState(1);
  const c = CASES[id], r = useMemo(() => check(c, seed, fixed), [c, seed, fixed]), last = r.trail.at(-1);
  // Long searches would bury the result, so show the first steps and the end.
  const shown = r.trail.length > 8 ? [...r.trail.slice(0, 4), null, ...r.trail.slice(-3)] : r.trail;
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Find a failing input, then make it small</h2>
      <p className="mt-1 text-sm text-soft">Random inputs run against a rule. When one breaks it, the tester keeps cutting the input down while it still fails.</p>
      <div className="mt-5"><Choice label="Function under test" value={id} options={IDS.map((x) => ({ id: x, label: CASES[x].name }))} onChange={setId} /></div>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2"><div className="well"><dt className="label">Rule for every input</dt><dd>{c.rule}</dd></div><div className="well"><dt className="label">{fixed ? "Bug, now fixed" : "Bug in this version"}</dt><dd>{c.bug}</dd></div></dl>
      <div className="mt-5 flex flex-wrap gap-2"><button type="button" className="btn btn-main" onClick={() => setSeed(seed + 1)}>Run with a new seed</button><button type="button" className="btn" aria-pressed={fixed} onClick={() => setFixed(!fixed)}>Use the fixed version</button></div>
      <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Seed" value={seed} /><Stat label="Inputs tried" value={r.tried} /><Stat label="Result" value={r.passed ? "passed" : "failed"} tone={r.passed ? "text-good" : "text-bad"} /><Stat label="Smaller inputs tested" value={r.attempts} /></dl>
      {last && <ol className="mt-5 space-y-2" aria-label="Shrinking steps">{shown.map((x, i) => x === null ? <li key="gap" className="text-sm text-soft">{r.trail.length - 7} more steps</li> : (
        <li key={i} className={`well ${x === last ? "border-bad" : ""}`}><span className="label">{x === r.trail[0] ? "First failure" : x === last ? "Smallest failure" : "Still fails"}</span><span className="block break-all font-mono text-[13px]">{c.show(x)}</span>{x === last && <span className="mt-1 block break-all font-mono text-[13px] text-bad">gives {c.run(x, false)}</span>}</li>))}</ol>}
      <div className="mt-5"><Note tone={r.passed ? "border-good" : "border-bad"}>{r.passed ? `All ${r.tried} random inputs kept the rule. That is evidence, not proof: the tester only knows about inputs it tried.` : `Input ${r.tried} broke the rule. The same seed always gives the same failure, so it can be replayed while fixing the bug.`}</Note></div>
    </div>
  );
}
