export type Attack = "none" | "role" | "alg" | "key";
export type Verifier = "strict" | "header" | "decode";
/** Fixed issue time, so the page is the same on every load. */
export const ISSUED = 1_800_000_000, LIFE = 15 * 60, ISSUER = "login.example";
const SECRET = "demo-secret-visible-to-everyone-here";
const bytes = (s: string) => new TextEncoder().encode(s);
const toText = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromText = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const decode = (part: string) => JSON.parse(new TextDecoder().decode(fromText(part))) as Record<string, unknown>;
const pack = (o: object) => toText(bytes(JSON.stringify(o)));
const key = (secret: string) => crypto.subtle.importKey("raw", bytes(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
export async function sign(claims: object, secret = SECRET) {
  const body = `${pack({ alg: "HS256", typ: "JWT" })}.${pack(claims)}`;
  return `${body}.${toText(new Uint8Array(await crypto.subtle.sign("HMAC", await key(secret), bytes(body))))}`;
}
/** Issues a normal viewer token, then changes it the way an attacker could without knowing the secret. */
export async function make(attack: Attack) {
  const claims = { iss: ISSUER, sub: "user-7", role: "viewer", exp: ISSUED + LIFE }, admin = { ...claims, role: "admin" }, token = await sign(claims), [head, , signature] = token.split(".");
  if (attack === "role") return `${head}.${pack(admin)}.${signature}`;
  if (attack === "alg") return `${pack({ alg: "none", typ: "JWT" })}.${pack(admin)}.`;
  if (attack === "key") return sign(admin, "a-guess-by-the-attacker");
  return token;
}
export async function verify(token: string, how: Verifier, now: number): Promise<{ ok: boolean; reason: string }> {
  const [h, p, s] = token.split("."), header = decode(h), claims = decode(p), accept = (reason: string) => ({ ok: true, reason }), reject = (reason: string) => ({ ok: false, reason });
  if (how === "decode") return accept("read the claims without checking anything");
  if (how === "header" && header.alg === "none") { if ((claims.exp as number) <= now) return reject("the token has expired"); return accept("the token said it needs no signature, and the server believed it"); }
  if (header.alg !== "HS256") return reject(`algorithm "${header.alg}" is not on the server's list`);
  if (!(await crypto.subtle.verify("HMAC", await key(SECRET), fromText(s), bytes(`${h}.${p}`)))) return reject("the signature does not match the content");
  if ((claims.exp as number) <= now) return reject("the token has expired");
  if (claims.iss !== ISSUER) return reject("the issuer is unknown");
  return accept("signature, algorithm, issuer and expiry are all right");
}
