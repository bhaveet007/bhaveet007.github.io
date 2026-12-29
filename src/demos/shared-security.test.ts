import assert from "node:assert/strict";
import { test } from "node:test";
import { ISSUED, LIFE, make, verify, type Attack } from "./shared-security.ts";
const ok = async (a: Attack, v: "strict" | "header" | "decode", now = ISSUED + 60) => (await verify(await make(a), v, now)).ok;
test("the strict check accepts only the untouched token", async () => { assert.ok(await ok("none", "strict")); for (const a of ["role", "alg", "key"] as const) assert.equal(await ok(a, "strict"), false); });
test("trusting the header lets the unsigned token in", async () => { assert.ok(await ok("alg", "header")); assert.equal(await ok("role", "header"), false); });
test("decoding alone accepts everything", async () => { for (const a of ["role", "alg", "key"] as const) assert.ok(await ok(a, "decode")); });
test("expiry is enforced to the second", async () => { assert.ok(await ok("none", "strict", ISSUED + LIFE - 1)); assert.equal(await ok("none", "strict", ISSUED + LIFE), false); });
