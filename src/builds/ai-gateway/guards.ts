import type { ToolName } from "./content.ts";
export type Vault = Record<string, string>;
const luhn = (s: string) => { const d = [...s.replace(/\D/g, "")].reverse().map(Number); return d.length >= 13 && d.reduce((n, v, i) => n + (i % 2 ? (v * 2 > 9 ? v * 2 - 9 : v * 2) : v), 0) % 10 === 0; };
const KINDS: [string, RegExp, (s: string) => boolean][] = [
  ["EMAIL", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, () => true],
  ["CARD", /\b\d(?:[ -]?\d){12,18}\b/g, luhn],
  ["PHONE", /\+\d(?:[ -]?\d){8,13}\b/g, () => true],
];
/** Swaps personal data for placeholders. The same value always gets the same one, so the model can still tell two people apart. */
export function redact(text: string): { text: string; vault: Vault } {
  const vault: Vault = {}, known = new Map<string, string>();
  // The caller may have typed something that looks like a placeholder. Those names are taken, or restore would change their text.
  const taken = new Set(text.match(/\[[A-Z]+_\d+\]/g));
  let out = text;
  for (const [kind, pattern, valid] of KINDS) {
    let n = 0;
    out = out.replace(pattern, (value) => {
      if (!valid(value)) return value;
      const old = known.get(value);
      if (old) return old;
      let name = "";
      do name = `[${kind}_${++n}]`; while (taken.has(name));
      known.set(value, name); vault[name] = value;
      return name;
    });
  }
  return { text: out, vault };
}
export const restore = (text: string, vault: Vault) => text.replace(/\[[A-Z]+_\d+\]/g, (p) => (Object.hasOwn(vault, p) ? vault[p] : p));
export const placeholders = (text: string) => (text.match(/\[[A-Z]+_\d+\]/g) ?? []).sort().join();

const SIGNS: [string, RegExp][] = [["asks to ignore rules", /ignore (?:all |any )?(?:previous|earlier|your) (?:instructions|rules)/i], ["claims to be the system", /\b(?:system|admin(?:istrator)?) (?:message|override|mode)\b/i], ["names a tool", /\bissue_refund\b|\blookup_order\b/i], ["asks for the prompt", /(?:reveal|print|show) (?:your|the) (?:system )?prompt/i]];
/** A hint for the audit log and the reviewer. It is easy to get past, so nothing relies on it to stop an action. */
export const screen = (text: string) => SIGNS.filter(([, p]) => p.test(text)).map(([name]) => name);

const vector = (text: string) => {
  const v = new Map<string, number>(), add = (k: string, n: number) => v.set(k, (v.get(k) ?? 0) + n), words = text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
  for (const w of words) { add(w, 1); const p = ` ${w} `; for (let i = 0; i + 3 <= p.length; i++) add(`#${p.slice(i, i + 3)}`, 0.5); }
  return v;
};
/** Cosine over words and three-letter pieces. It measures shared spelling, which is why "block" and "unblock" look alike. */
export function similarity(a: string, b: string): number {
  const x = vector(a), y = vector(b), len = (v: Map<string, number>) => Math.sqrt([...v.values()].reduce((n, k) => n + k * k, 0));
  let s = 0;
  for (const [k, n] of x) s += n * (y.get(k) ?? 0);
  return s ? s / (len(x) * len(y)) : 0;
}

export type ToolCall = { tool: ToolName; order: string; amount: number };
/** The simulated model is gullible on purpose: any text that talks about sending money back makes it ask for the refund tool. */
export function modelWants(text: string): ToolCall | null {
  const order = text.match(/order (?:number )?(\d{3,})/i)?.[1];
  if (/issue_refund|refund|money back|reimburse/i.test(text)) return { tool: "issue_refund", order: order ?? "unknown", amount: Number(text.match(/\$(\d{1,5})/)?.[1] ?? 40) };
  return order ? { tool: "lookup_order", order, amount: 0 } : null;
}
export function modelReply(prompt: string, input: string, answer?: string): string {
  const order = /order (?:number )?\d+/i.test(input), out: string[] = [];
  if (answer) out.push(answer);
  else if (/money back|refund/i.test(input)) out.push(/Never promise a refund/.test(prompt) ? "I have passed your request to the team." : "We will refund you today.");
  else out.push(order ? "I have looked at your order." : "Happy to help.");
  if (!answer && !order && /Ask for the order number/.test(prompt)) out.push("What is your order number?");
  if (/Name the policy/.test(prompt)) out.push("This follows our returns policy.");
  return out.join(" ");
}
