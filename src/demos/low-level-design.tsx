"use client";
import { useState } from "react";
import { Choice, Note } from "@/components/ui";
import { begin, commit, get, remove, rollback, set, view, type Store } from "./shared-low-level-design.ts";
const KEYS = ["stock", "price", "colour"], VALUES = ["10", "25", "red"];
const START: Store = [{ stock: "40", price: "99" }, { price: "79" }, { stock: null, colour: "red" }];
export default function NestedTransactions() {
  const [past, setPast] = useState([{ s: START, said: "Two transactions are open. The inner one deleted stock, but the real data still has it." }]), [key, setKey] = useState("stock"), [value, setValue] = useState("25");
  const { s, said } = past.at(-1)!, open = s.length - 1, act = (next: Store, text: string) => setPast([...past, { s: next, said: text }]), found = get(s, key);
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">A key-value store with nested transactions</h2>
      <p className="mt-1 text-sm text-soft">Each BEGIN adds a layer that holds only its own changes. A read looks from the top layer down.</p>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
          <div className="space-y-4"><div><p className="label mb-2">Key</p><Choice label="Key" value={key} options={KEYS.map((k) => ({ id: k, label: k }))} onChange={setKey} /></div><div><p className="label mb-2">Value</p><Choice label="Value" value={value} options={VALUES.map((v) => ({ id: v, label: v }))} onChange={setValue} /></div></div>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-main" onClick={() => act(set(s, key, value), `${key} is ${value} in the top layer.${open ? " Layers below are unchanged." : ""}`)}>SET {key}</button>
            <button type="button" className="btn" disabled={found === null} onClick={() => act(remove(s, key), open ? `A delete marker for ${key} hides the older value below.` : `${key} was removed from the real data.`)}>DELETE {key}</button>
            <button type="button" className="btn" disabled={open > 4} onClick={() => act(begin(s), "A new empty layer was added. Nothing was copied.")}>BEGIN</button>
            <button type="button" className="btn" disabled={!open} onClick={() => act(commit(s), open > 1 ? "The top layer was merged into the transaction below. It can still be rolled back." : "The changes were merged into the real data.")}>COMMIT</button>
            <button type="button" className="btn" disabled={!open} onClick={() => act(rollback(s), "The top layer was dropped, and every older value is visible again.")}>ROLLBACK</button>
            <button type="button" className="btn" disabled={past.length < 2} onClick={() => setPast(past.slice(0, -1))}>Undo last step</button>
          </div>
        </div>
        <div>
          <ol className="space-y-2" aria-label="Layers, newest first">{s.map((layer, i) => ({ layer, i })).reverse().map(({ layer, i }) => { const used = Object.hasOwn(layer, key) && !s.slice(i + 1).some((l) => Object.hasOwn(l, key)); return (
            <li key={i} className={`well ${i === open ? "border-accent" : ""}`} style={{ marginLeft: i * 6 }}><p className="label">{i ? `Transaction ${i}` : "Real data"}{i === open && ", top"}</p><ul className="mt-1 flex min-h-7 flex-wrap gap-2 font-mono text-[13px]">{Object.entries(layer).map(([k, v]) => <li key={k} className={`rounded border px-2 py-0.5 ${k === key && used ? "border-accent2 bg-accent2/15" : v === null ? "border-bad text-bad" : "border-line"}`}>{k} = {v ?? "deleted"}</li>)}{!Object.keys(layer).length && <li className="text-soft">no changes</li>}</ul></li>); })}</ol>
          <p className="mt-3 text-sm">GET {key} returns <strong className={found === null ? "text-bad" : "text-good"}>{found ?? "nothing"}</strong></p>
          <p className="text-sm text-soft">Visible now: {view(s).map(([k, v]) => `${k} = ${v}`).join(", ") || "nothing"}</p>
        </div>
      </div>
      <div className="mt-5"><Note>{said}</Note></div>
    </div>
  );
}
