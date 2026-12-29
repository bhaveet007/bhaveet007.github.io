import { Redo2, Undo2, Wifi, WifiOff } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { parse, unshared, visible, walk, type Device, type Key } from "./engine.ts";
import { person } from "./people.ts";

type Props = { d: Device; marked: Set<Key>; onText: (s: string) => void; onTitle: (s: string) => void; onUndo: () => void; onRedo: () => void; onOnline: () => void; onCompose: (on: boolean) => void };
/** A real text field with a coloured copy of its text behind it. The two share one grid cell, so they wrap alike. */
export function Editor({ d, marked, onText, onTitle, onUndo, onRedo, onOnline, onCompose }: Props) {
  const box = useRef<HTMLTextAreaElement>(null), caret = useRef<[Key | null, Key | null]>([null, null]);
  const chars = visible(d.doc), text = chars.map((n) => n.text).join(""), me = person(d.site), waiting = unshared(d);
  // The cursor is remembered as "after this character", so it stays put when text arrives before it.
  const remember = () => {
    const b = box.current!, find = (offset: number) => { let at = 0, key: Key | null = null; for (const n of visible(d.doc)) { if (at >= offset) break; at += n.text.length; key = n.key; } return key; };
    caret.current = [find(b.selectionStart), find(b.selectionEnd)];
  };
  const latest = useRef(remember);
  useEffect(() => { latest.current = remember; });
  useEffect(() => {
    const moved = () => { if (document.activeElement === box.current) latest.current(); };
    document.addEventListener("selectionchange", moved);
    return () => document.removeEventListener("selectionchange", moved);
  }, []);
  useLayoutEffect(() => {
    const b = box.current!;
    if (document.activeElement !== b) return;
    const shown = new Set(chars.map((n) => n.key)), all = walk(d.doc);
    const offset = (key: Key | null, now: number) => { if (key === null) return 0; let at = 0; for (const n of all) { if (shown.has(n.key)) at += n.text.length; if (n.key === key) return at; } return now; };
    const [start, end] = [offset(caret.current[0], b.selectionStart), offset(caret.current[1], b.selectionEnd)];
    if (b.selectionStart !== start || b.selectionEnd !== end) b.setSelectionRange(start, end);
  }, [text]); // Only a change of text can move the cursor.
  const keys = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "z" || k === "y") { e.preventDefault(); if (k === "y" || e.shiftKey) onRedo(); else onUndo(); }
  };
  const face = "col-start-1 row-start-1 min-h-44 w-full whitespace-pre-wrap break-words p-3 text-base leading-8 [overflow-wrap:anywhere]";
  return (
    <section aria-label={`${d.site}'s device`} className={`flex min-w-0 flex-col rounded-lg border bg-bg ${d.online ? "border-line" : "border-dashed border-warn"}`}>
      <header className="flex items-center justify-between gap-2 border-b border-line p-3">
        <div><h3 className="font-medium"><i className={`mr-2 inline-block size-2.5 rounded-full ${me.dot}`} />{d.site}</h3><p className="text-[13px] text-soft">{waiting ? `${waiting} change${waiting === 1 ? "" : "s"} not shared yet` : "Everything is shared"}</p></div>
        <button type="button" role="switch" aria-checked={d.online} aria-label={`${d.site} online`} onClick={onOnline} className={`btn ${d.online ? "" : "border-warn"}`}>{d.online ? <Wifi size={16} aria-hidden className="text-good" /> : <WifiOff size={16} aria-hidden className="text-warn" />}{d.online ? "Online" : "Offline"}</button>
      </header>
      <input value={d.doc.title.value} onChange={(e) => onTitle(e.target.value)} onKeyDown={keys} aria-label={`Title on ${d.site}'s device`} className="w-full border-b border-line bg-transparent px-3 py-2 text-base font-medium" />
      <div className="grid flex-1">
        <div aria-hidden className={face}>{chars.map((n) => { const by = person(parse(n.key).site); return n.text === "\n" ? "\n" : <span key={n.key} className={`border-b-2 ${by.fill} ${by.line} ${by.style} ${marked.has(n.key) ? "bg-accent text-bg" : ""}`}>{n.text}</span>; })}{"\u200b"}</div>
        <textarea ref={box} value={text} spellCheck={false} aria-label={`Text on ${d.site}'s device`} className={`${face} resize-none overflow-hidden bg-transparent text-transparent caret-ink`}
          onChange={(e) => { onText(e.target.value); remember(); }} onKeyDown={keys} onCompositionStart={() => onCompose(true)} onCompositionEnd={() => onCompose(false)} onBlur={() => onCompose(false)} />
      </div>
      <footer className="flex flex-wrap items-center gap-2 border-t border-line p-2"><button type="button" className="btn" disabled={!d.undo.length} onClick={onUndo} aria-label={`Undo ${d.site}'s last change`}><Undo2 size={16} aria-hidden />Undo mine</button><button type="button" className="btn" disabled={!d.redo.length} onClick={onRedo} aria-label={`Redo ${d.site}'s last change`}><Redo2 size={16} aria-hidden />Redo</button>
        {d.skew !== 0 && <span className="px-1 text-[13px] text-soft">Clock {d.skew / 60000} min fast</span>}</footer>
    </section>
  );
}
