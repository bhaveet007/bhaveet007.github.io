"use client";
import { useState } from "react";
import { Choice, Note, Stat } from "@/components/ui";
import { apply, bits, popcount, signed, type Op } from "./shared-bits-and-maths.ts";
import { Frame } from "./shared-problem-solving.tsx";
const OPS: { id: Op; label: string; sign: string }[] = [{ id: "add", label: "Add", sign: "+" }, { id: "sub", label: "Subtract", sign: "−" }, { id: "and", label: "AND", sign: "AND" }, { id: "or", label: "OR", sign: "OR" }, { id: "xor", label: "XOR", sign: "XOR" }, { id: "not", label: "NOT A", sign: "NOT" }, { id: "shl", label: "Shift left", sign: "<<" }, { id: "sar", label: "Shift right, keep sign", sign: ">>" }, { id: "shr", label: "Shift right, fill zero", sign: ">>>" }];
const TRY: { label: string; a: number; b: number; op: Op }[] = [{ label: "127 + 1", a: 127, b: 1, op: "add" }, { label: "-1 + 1", a: 255, b: 1, op: "add" }, { label: "Negate 5: 0 − 5", a: 0, b: 5, op: "sub" }, { label: "Lowest bit off: 88 AND 87", a: 88, b: 87, op: "and" }];
function Row({ name, value, onChange }: { name: string; value: number; onChange?: (v: number) => void }) {
  return (
    <div className="grid items-center gap-x-5 gap-y-1 md:grid-cols-[3.5rem_minmax(0,25rem)_1fr]"><span className="font-medium">{name}</span>
      <div className="grid grid-cols-8 gap-1">{bits(value).map((b, i) => { const place = 7 - i, look = `grid min-h-11 place-items-center rounded-md border font-mono text-lg ${b ? "border-accent bg-accent/25 font-bold" : "border-line bg-bg text-soft"}`; return onChange ? <button key={i} type="button" aria-pressed={!!b} aria-label={`${name}, bit ${place}, worth ${place === 7 ? -128 : 2 ** place} signed`} className={`${look} hover:border-accent2`} onClick={() => onChange(value ^ (1 << place))}>{b}</button> : <span key={i} className={look}>{b}</span>; })}</div>
      <span className="text-sm tabular-nums"><span className="text-soft">signed</span> {signed(value)}<span className="ml-4 text-soft">unsigned</span> {value}</span></div>
  );
}
export default function Demo() {
  const [a, setA] = useState(127), [b, setB] = useState(1), [op, setOp] = useState<Op>("add"), r = apply(op, a, b), maths = op === "add" || op === "sub", shift = op === "shl" || op === "sar" || op === "shr", sign = OPS.find((o) => o.id === op)!.sign;
  const text = op === "not" ? `NOT flips every bit. In two's complement that is always -A - 1: here ${signed(r.result)}. Add 1 and you have -A.`
    : shift ? `Shifts use the low three bits of B, so A moves by ${b & 7}. ${op === "sar" ? "Copies of the sign bit fill the gap, which divides and rounds down." : op === "shr" ? "Zeros fill the gap, so a negative number turns positive." : "Bits pushed past the left edge are lost."}`
    : !maths ? `${op === "and" ? "A result bit is on only where both inputs are on." : op === "or" ? "A result bit is on where either input is on." : "A result bit is on where the inputs differ, so A XOR A is zero."} The result has ${popcount(r.result)} bit${popcount(r.result) === 1 ? "" : "s"} set.`
    : r.overflow ? `The signed answer should be ${r.exact}, which does not fit between -128 and 127. It wraps to ${signed(r.result)}, and most languages give no warning.` : r.carry ? `The signed answer ${signed(r.result)} is right. Read as unsigned, the sum ran past the edge of eight bits and wrapped.` : `The answer fits both ways of reading it.`;
  return (
    <Frame title="Eight bits, read two ways" foot="The sums are done in your browser on 8-bit values. Wider integers behave the same way with larger limits.">
      <div><h3 className="label mb-2">Try one of these</h3><div className="flex flex-wrap gap-2">{TRY.map((t) => <button key={t.label} type="button" className="btn" onClick={() => { setA(t.a); setB(t.b); setOp(t.op); }}>{t.label}</button>)}</div></div>
      <div className="space-y-4">
        <div aria-hidden className="grid gap-x-5 md:grid-cols-[3.5rem_minmax(0,25rem)_1fr]"><span className="hidden md:block" /><div className="grid grid-cols-8 gap-1 text-center text-xs tabular-nums text-soft">{bits(0).map((_, i) => <span key={i}>{i ? 2 ** (7 - i) : "±128"}</span>)}</div></div>
        <Row name="A" value={a} onChange={setA} />{op !== "not" && <Row name="B" value={b} onChange={setB} />}
        <Choice label="Operation" value={op} options={OPS} onChange={setOp} />
        <Row name="Result" value={r.result} />
      </div>
      <Note tone={r.overflow ? "border-bad" : r.carry ? "border-warn" : "border-good"}>{text}</Note>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Expression" value={<span className="font-mono text-base">{op === "not" ? `NOT ${signed(a)}` : `${signed(a)} ${sign} ${shift ? b & 7 : signed(b)}`}</span>} /><Stat label="Signed overflow" value={!maths ? "not used" : r.overflow ? "yes" : "no"} tone={r.overflow ? "text-bad" : ""} /><Stat label={op === "sub" ? "Unsigned borrow" : "Unsigned carry"} value={!maths ? "not used" : r.carry ? "yes" : "no"} tone={r.carry ? "text-warn" : ""} /><Stat label="Bits set" value={popcount(r.result)} /></dl>
      <p className="text-sm text-soft">Click any bit in A or B to flip it. The leftmost bit is worth -128 when signed and 128 when unsigned; every other bit means the same in both.</p>
    </Frame>
  );
}
