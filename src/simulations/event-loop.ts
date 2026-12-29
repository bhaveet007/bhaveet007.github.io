/** A tiny interpreter for the parts of JavaScript scheduling the demo needs. Tests compare its output with the real engine. */
export type Op =
  | { do: "log"; text: string; line: number }
  | { do: "timeout"; name: string; line: number; body: Op[] }
  | { do: "promise"; name: string; line: number; body: Op[] };
export type Frame = { line: number | null; stack: string[]; timers: string[]; micro: string[]; macro: string[]; out: string[]; note: string };
export type Program = { id: string; label: string; code: string; ops: Op[] };
type Task = { name: string; body: Op[] };

export function run(ops: Op[]): Frame[] {
  const frames: Frame[] = [], out: string[] = [];
  let timers: Task[] = [], macro: Task[] = [], micro: Task[] = [];
  const names = (t: Task[]) => t.map((x) => x.name);
  const snap = (line: number | null, stack: string[], note: string) =>
    frames.push({ line, stack, timers: names(timers), micro: names(micro), macro: names(macro), out: [...out], note });
  const exec = (body: Op[], base: string) => {
    for (const op of body) {
      if (op.do === "log") { out.push(op.text); snap(op.line, [base, "console.log()"], `console.log runs now and prints "${op.text}".`); }
      else if (op.do === "timeout") { timers.push(op); snap(op.line, [base, "setTimeout()"], `The timer is handed to the runtime. ${op.name} can't run until the stack is empty.`); }
      else { micro.push(op); snap(op.line, [base, "promise.then()"], `The promise is already resolved, so ${op.name} joins the microtask queue.`); }
    }
  };
  const drain = () => {
    while (micro.length) { const t = micro.shift()!; snap(null, [t.name], `The stack is empty, so the event loop takes ${t.name} from the microtask queue.`); exec(t.body, t.name); }
  };
  snap(null, ["main()"], "Node.js starts running the script from the top.");
  exec(ops, "main()");
  snap(null, [], "The script has finished and the stack is empty. Microtasks go first.");
  drain();
  while (timers.length || macro.length) {
    if (!macro.length) { macro = timers; timers = []; snap(null, [], "The timers have expired, so their callbacks join the callback queue."); }
    const t = macro.shift()!;
    snap(null, [t.name], `No microtasks are left, so the event loop runs ${t.name}.`);
    exec(t.body, t.name);
    drain();
  }
  snap(null, [], "Every queue is empty. The event loop waits for more work.");
  return frames;
}

export const PROGRAMS: Program[] = [
  { id: "classic", label: "Promise vs timer",
    code: `console.log("Start");\n\nsetTimeout(() => {\n  console.log("Timeout");\n}, 0);\n\nPromise.resolve().then(() => {\n  console.log("Promise");\n});\n\nconsole.log("End");`,
    ops: [
      { do: "log", text: "Start", line: 1 },
      { do: "timeout", name: "timeout callback", line: 3, body: [{ do: "log", text: "Timeout", line: 4 }] },
      { do: "promise", name: "promise callback", line: 7, body: [{ do: "log", text: "Promise", line: 8 }] },
      { do: "log", text: "End", line: 11 },
    ] },
  { id: "between", label: "Microtask between timers",
    code: `setTimeout(() => {\n  console.log("Timer 1");\n  Promise.resolve().then(() => {\n    console.log("Microtask");\n  });\n}, 0);\n\nsetTimeout(() => {\n  console.log("Timer 2");\n}, 0);\n\nconsole.log("Main");`,
    ops: [
      { do: "timeout", name: "timer 1", line: 1, body: [{ do: "log", text: "Timer 1", line: 2 }, { do: "promise", name: "microtask", line: 3, body: [{ do: "log", text: "Microtask", line: 4 }] }] },
      { do: "timeout", name: "timer 2", line: 8, body: [{ do: "log", text: "Timer 2", line: 9 }] },
      { do: "log", text: "Main", line: 12 },
    ] },
  { id: "chain", label: "Microtasks can jump the queue",
    code: `setTimeout(() => {\n  console.log("Timer");\n}, 0);\n\nPromise.resolve().then(() => {\n  console.log("First");\n  Promise.resolve().then(() => {\n    console.log("Second");\n  });\n});`,
    ops: [
      { do: "timeout", name: "timer", line: 1, body: [{ do: "log", text: "Timer", line: 2 }] },
      { do: "promise", name: "first", line: 5, body: [{ do: "log", text: "First", line: 6 }, { do: "promise", name: "second", line: 7, body: [{ do: "log", text: "Second", line: 8 }] }] },
    ] },
];

/** Simulated wall time for n requests that each wait on a 100 ms query. */
export const ioTime = (n: number, blocking: boolean) => (blocking ? n * 100 : 100 + n * 2);
