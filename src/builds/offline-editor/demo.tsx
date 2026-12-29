"use client";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useReducer, useRef, useState } from "react";
import { Choice, Note, Slider, useClock, useStill } from "@/components/ui";
import { Editor } from "./editor.tsx";
import { advance, cleanUp, converged, createWorld, damage, deviceOf, history, keyOf, lostFrom, parse, redo, replace, setOnline, setText, setTitle, textOf, tombstones, undo, visible, walk, type World } from "./engine.ts";
import { PEOPLE, person, SITES } from "./people.ts";
import { Graph, Network } from "./pictures.tsx";

/** The page opens with two people offline, each having changed the same line. */
function opening(): World {
  const w = createWorld(SITES, 11, { duplicate: 0.2, skew: [0, 0, 180_000] });
  const end = (site: string, s: string) => replace(w, site, visible(deviceOf(w, site).doc).length, 0, s);
  setTitle(w, "Asha", "Site visit on Tuesday"); end("Asha", "Meet at the north gate.\n"); advance(w, 2000);
  end("Meera", "Parking is behind the shed 🚐\n"); advance(w, 2000);
  end("Ravi", "Bring rope"); advance(w, 3000);
  setOnline(w, "Asha", false); setOnline(w, "Ravi", false);
  replace(w, "Asha", 12, 5, "south"); advance(w, 400);
  end("Asha", ", two torches"); advance(w, 900); end("Ravi", " and drinking water"); advance(w, 1500);
  return w;
}
const EXTRA: [string, string][] = [[", spare gloves", ", the site map"], [", a ladder", ", hard hats"], [", a camera 📷", ", snacks 🍎"], [", a radio", ", chalk"]];
type Step = { at: number; run: (w: World) => void; say?: string };

export default function OfflineEditor() {
  const [w, setW] = useState(opening), [, draw] = useReducer((n: number) => n + 1, 0), steps = useRef<Step[]>([]), composing = useRef(false), rounds = useRef(0);
  const [on, setOn] = useState(true), [look, setLook] = useState("Meera"), [chosen, setChosen] = useState<string | null>(null), [story, setStory] = useState<string | null>(null), still = useStill();
  const ms = still ? 300 : 100;
  // Messages wait while an input method is composing a character, because changing the field would cancel it.
  const ref = useClock<HTMLDivElement>(on, ms, () => {
    if (composing.current) return;
    advance(w, ms);
    while (steps.current.length && steps.current[0].at <= w.now) { const s = steps.current.shift()!; s.run(w); if (s.say) setStory(s.say); if (!steps.current.length) setTimeout(draw, 0); }
    draw();
  });
  const act = (fn: () => void) => { fn(); draw(); };
  const guide = () => {
    const [a, b] = EXTRA[rounds.current++ % EXTRA.length], list: Step[] = [], end = (site: string, s: string) => (x: World) => replace(x, site, visible(deviceOf(x, site).doc).length, 0, s);
    let t = w.now + 100;
    const add = (gap: number, run: Step["run"], say?: string) => { list.push({ at: t, run, say }); t += gap; };
    add(1500, (x) => { for (const s of SITES) setOnline(x, s, true); }, "First, everyone is online and gets the same text.");
    add(1200, (x) => { setOnline(x, "Asha", false); setOnline(x, "Ravi", false); }, "Asha and Ravi lose their connection.");
    [...a].forEach((c, i) => add(110, end("Asha", c), i ? undefined : "Asha adds to the end of the text."));
    t += 700;
    [...b].forEach((c, i) => add(110, end("Ravi", c), i ? undefined : "Ravi adds to the same place, without seeing Asha's words."));
    t += 1200;
    add(2500, (x) => { setOnline(x, "Asha", true); setOnline(x, "Ravi", true); }, "Both reconnect and send only the changes the others lack.");
    add(0, () => setLook("Asha"), "Both additions survived, each in one piece. Below, the version that saves whole files kept only one of them.");
    steps.current = list; setOn(true); draw();
  };
  const same = converged(w), away = w.devices.filter((d) => !d.online).map((d) => d.site), changes = history(w), pick = changes.find((c) => c.id === chosen);
  const marked = new Set(pick?.ops.flatMap((o) => (o.type === "insert" ? [keyOf(o)] : [])) ?? []);
  const d = deviceOf(w, look), lost = lostFrom(d), stored = walk(d.doc), seen = new Set(visible(d.doc).map((n) => n.key)), dead = tombstones(d), blanked = stored.filter((n) => !n.text).length, folded = Math.min(...w.devices.map((x) => x.folded));
  return (
    <div ref={ref} className="panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-main" disabled={steps.current.length > 0} onClick={guide}>{steps.current.length ? "Playing" : "Both edit offline, then reconnect"}</button>
        <button type="button" className="btn" disabled={!away.length} onClick={() => act(() => { steps.current = []; setStory(null); for (const s of SITES) setOnline(w, s, true); })}>Reconnect everyone</button>
        <button type="button" className="btn" onClick={() => setOn(!on)}>{on ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{on ? "Pause network" : "Resume network"}</button>
        <button type="button" className="btn" onClick={() => { steps.current = []; setStory(null); setChosen(null); setW(opening()); }}><RotateCcw size={16} aria-hidden />Reset</button>
      </div>
      <div className="mt-5"><Note tone={same ? "border-good" : "border-warn"}>{story ?? (same ? "All three devices hold the same text. Take someone offline and type in two places at once." : away.length ? `${away.join(" and ")} ${away.length > 1 ? "are" : "is"} offline, so the devices show different text. Type anywhere, then reconnect.` : "Changes are on their way.")}<span className="block text-sm text-soft">{same ? "Same text everywhere, confirmed by hash." : "Devices differ right now."}</span></Note></div>
      <div className="mt-3"><Network w={w} /></div>
      <div className="mt-2 grid gap-4 lg:grid-cols-3">{w.devices.map((x) => <Editor key={x.site} d={x} marked={marked} onText={(s) => act(() => { setStory(null); setText(w, x.site, s); })} onTitle={(s) => act(() => setTitle(w, x.site, s))} onUndo={() => act(() => undo(w, x.site))} onRedo={() => act(() => redo(w, x.site))} onOnline={() => act(() => { setStory(null); setOnline(w, x.site, !x.online); })} onCompose={(c) => { composing.current = c; }} />)}</div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">{PEOPLE.map((p) => <li key={p.site}><span className={`mr-2 border-b-2 px-1 ${p.fill} ${p.line} ${p.style}`}>Aa</span>Written by {p.site}</li>)}</ul>

      <div className="mt-6 border-t border-line pt-5"><h3 className="font-medium">History</h3><p className="mb-3 mt-1 text-sm text-soft">Lines show what each person had seen. Changes in one column were made without knowing about each other. Dots show which devices have a change. {folded > 0 && `${folded} older changes were cleared.`}</p>
        {changes.length ? <Graph w={w} changes={changes} chosen={chosen} onChoose={setChosen} /> : <p className="well text-sm text-soft">Every change is on every device, so the history has been cleared. Type to start a new one.</p>}
        <p className="mt-2 min-h-6 text-sm">{pick ? `${pick.site}, ${pick.ops.length} change${pick.ops.length === 1 ? "" : "s"}: ${pick.label}${marked.size ? ". Highlighted above." : ""}` : <span className="text-soft">Select a change to find its text above.</span>}</p></div>

      <div className="mt-6 border-t border-line pt-5"><div className="flex flex-wrap items-center gap-3"><h3 className="font-medium">Look at one device</h3><Choice label="Device to look at" value={look} options={SITES.map((s) => ({ id: s, label: s }))} onChange={setLook} /></div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <section className="well min-w-0"><h4 className="font-medium">Merging changes</h4><p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{textOf(d.doc)}</p><p className="mt-3 text-sm text-good">Keeps everything nobody deleted</p></section>
          <section className={`well min-w-0 ${lost.length ? "border-bad" : ""}`}><h4 className="font-medium">Saving whole files, last save wins</h4><p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{d.saved.chars.map((c) => c.text).join("")}</p>
            <p className={`mt-3 text-sm ${lost.length ? "text-bad" : "text-soft"}`}>{lost.length ? <>Lost {lost.length} character{lost.length === 1 ? "" : "s"} nobody deleted: {SITES.filter((s) => lost.some((n) => parse(n.key).site === s)).map((s) => `“${lost.filter((n) => parse(n.key).site === s).map((n) => n.text).join("").trim()}” by ${s}`).join(", ")}</> : "Nothing lost so far"}</p></section>
        </div>
        <div className="well mt-4"><h4 className="font-medium">What {look}&apos;s device stores</h4>
          <p className="mt-2 leading-8 [overflow-wrap:anywhere]">{stored.map((n) => seen.has(n.key) ? <span key={n.key} className={`border-b-2 ${person(parse(n.key).site).line} ${person(parse(n.key).site).style}`}>{n.text === "\n" ? "↵ " : n.text}</span> : <span key={n.key} className="text-bad line-through">{n.text === "" ? "▯" : n.text === "\n" ? "↵" : n.text}</span>)}</p>
          <p className="mt-2 text-sm text-soft">{seen.size} visible, {dead} deleted{dead > 0 && ` (${dead - blanked} with their text, ${blanked} as empty places)`}, {d.log.length} changes in the log.{d.cleaning && ` Removed ${d.removed} for good.`}</p>
          <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn" onClick={() => act(() => { for (const s of SITES) cleanUp(w, s); })}>Clear undo history and deleted text</button><button type="button" className="btn" onClick={() => act(() => damage(w, look))}>Damage a character on {look}&apos;s device</button></div>
          {d.cleaning && dead > blanked && <p className="mt-2 text-sm text-warn">{away.length ? `Waiting for ${away.join(" and ")}. Deleted text stays until every device agrees, because late changes may depend on it.` : "Waiting for every device to agree."}</p>}
        </div></div>

      <div className="mt-6 grid gap-6 border-t border-line pt-5 lg:grid-cols-[20rem_1fr]">
        <div><Slider label="Messages lost on the way" value={Math.round(w.loss * 100)} min={0} max={80} step={10} unit="%" onChange={(n) => act(() => { w.loss = n / 100; })} /><p className="mt-2 text-sm tabular-nums text-soft">{w.sent.toLocaleString("en-GB")} sent, {w.lost} lost, {w.repeated} delivered twice. Messages also arrive out of order.</p></div>
        <div role="log" aria-label="Recent activity" className="min-h-28 text-sm"><ul className="space-y-1">{w.log.slice(-5).reverse().map((e, i) => <li key={`${e.t}-${i}-${e.site}`}><span className="mr-2 tabular-nums text-soft">{(e.t / 1000).toFixed(1)} s</span><span className={e.tone === "bad" ? "text-bad" : e.tone === "good" ? "text-good" : ""}>{e.site} {e.text}</span></li>)}</ul></div>
      </div>
      <p className="mt-4 text-sm text-soft">All three devices and the network between them run in this page. Nothing you type leaves your browser.</p>
    </div>
  );
}
