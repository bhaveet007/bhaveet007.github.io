"use client";
import { useEffect, useState } from "react";
import { Choice, Note, Slider } from "@/components/ui";
import { decode, ISSUED, LIFE, make, verify, type Attack, type Verifier } from "./shared-security.ts";
const ATTACKS: { id: Attack; label: string }[] = [{ id: "none", label: "Untouched" }, { id: "role", label: "Change role to admin" }, { id: "alg", label: "Claim no signature" }, { id: "key", label: "Sign with another key" }];
const SERVERS: { id: Verifier; name: string; how: string }[] = [{ id: "strict", name: "Strict server", how: "Fixed algorithm, then signature, expiry and issuer" }, { id: "header", name: "Trusting server", how: "Uses whatever algorithm the token names" }, { id: "decode", name: "Careless server", how: "Decodes the claims and skips verification" }];
const PARTS = ["text-accent", "text-accent2", "text-good"];
type Seen = { token: string; results: { ok: boolean; reason: string }[] };
export default function TokenTampering() {
  const [attack, setAttack] = useState<Attack>("alg"), [minute, setMinute] = useState(1), [seen, setSeen] = useState<Seen | null>(null);
  useEffect(() => {
    let current = true;
    void (async () => { const token = await make(attack), results = await Promise.all(SERVERS.map((s) => verify(token, s.id, ISSUED + minute * 60))); if (current) setSeen({ token, results }); })();
    return () => { current = false; };
  }, [attack, minute]);
  const parts = seen?.token.split("."), claims = parts && decode(parts[1]), fooled = seen?.results.filter((r, i) => r.ok && (attack !== "none" || (minute * 60 >= LIFE && SERVERS[i].id === "decode"))).length ?? 0;
  return (
    <div className="panel p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Forge a signed token</h2>
      <p className="mt-1 text-sm text-soft">A login service issued a token for a viewer. Change it as an attacker would, and see which servers let you in. Signing and checking use your browser&apos;s real cryptography.</p>
      <div className="mt-5"><Choice label="What the attacker does" value={attack} options={ATTACKS} onChange={setAttack} /></div>
      <div className="mt-4 max-w-md"><Slider label="Minutes since it was issued (valid for 15)" value={minute} min={0} max={30} onChange={setMinute} /></div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div className="well"><p className="label">Token</p><p className="mt-1 min-h-28 break-all font-mono text-[13px]">{parts ? parts.map((p, i) => <span key={i} className={PARTS[i]}>{p || "(empty signature)"}{i < 2 && <span className="text-ink">.</span>}</span>) : "Signing..."}</p></div>
        <div className="well"><p className="label">Decoded without any key</p><p className="mt-1 break-all font-mono text-[13px] text-accent">{parts ? JSON.stringify(decode(parts[0])) : ""}</p><ul className="mt-2 font-mono text-[13px] text-accent2">{claims && Object.entries(claims).map(([k, v]) => <li key={k} className={k === "role" && v === "admin" ? "text-bad" : ""}>{k}: {String(v)}</li>)}</ul></div>
      </div>
      <ul className="mt-3 grid gap-3 lg:grid-cols-3">{SERVERS.map((s, i) => { const r = seen?.results[i]; return <li key={s.id} className={`well min-h-36 ${r ? (r.ok ? "border-good" : "border-bad") : ""}`}><h3 className="font-medium">{s.name}</h3><p className="text-sm text-soft">{s.how}</p>{r && <p className="mt-2 text-sm"><strong className={r.ok ? "text-good" : "text-bad"}>{r.ok ? `Accepted as ${String(claims!.role)}` : "Rejected"}</strong>: {r.reason}.</p>}</li>; })}</ul>
      <div className="mt-5"><Note tone={fooled ? "border-bad" : "border-good"}>{fooled ? `${fooled} of 3 servers accepted a token they should have refused. The token is only text from a stranger until the server's own rules say otherwise.` : attack === "none" ? "This is the genuine token. Anyone can read it, so never put secrets inside." : "Every server refused it."}</Note></div>
      <p className="mt-3 text-sm text-soft">The demo secret ships with this page. A real one never leaves the server.</p>
    </div>
  );
}
