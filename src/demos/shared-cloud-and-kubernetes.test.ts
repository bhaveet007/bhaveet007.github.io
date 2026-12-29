import assert from "node:assert/strict";
import { test } from "node:test";
import { best, build } from "./shared-cloud-and-kubernetes.ts";
const early = ["from", "source", "tools", "manifest", "install", "build"];
test("copying source early reinstalls everything after a source change", () => assert.equal(build(early, "source").seconds, 85));
test("the best order rebuilds only the copy and the build", () => { const b = best(); assert.equal(b[0], "from"); assert.equal(build(b, "source").seconds, 26); assert.equal(build(b, "packages").seconds <= 67, true); });
test("no change means every layer is cached, and a new base rebuilds all", () => { assert.equal(build(early, "nothing").seconds, 0); assert.ok(build(early, "base").lines.every((l) => l.state === "rebuilt")); });
test("a step before its input stops the build", () => { const b = build(["from", "install", "manifest", "source", "tools", "build"], "source"); assert.equal(b.ok, false); assert.equal(b.lines[1].state, "failed"); assert.equal(b.lines[2].state, "skipped"); });
