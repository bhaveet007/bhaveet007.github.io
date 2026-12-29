import assert from "node:assert/strict";
import { test } from "node:test";
import { begin, commit, get, remove, rollback, set, view, type Store } from "./shared-low-level-design.ts";
const base: Store = [{ a: "1", b: "2" }];
test("rollback restores the old values", () => { const s = remove(set(begin(base), "a", "9"), "b"); assert.equal(get(s, "a"), "9"); assert.equal(get(s, "b"), null); assert.deepEqual(rollback(s), base); });
test("an inner commit still falls with the outer rollback", () => { const s = commit(set(begin(set(begin(base), "a", "5")), "a", "6")); assert.equal(get(s, "a"), "6"); assert.deepEqual(rollback(s), base); });
test("a committed delete leaves no marker behind", () => { const s = commit(commit(remove(begin(begin(base)), "b"))); assert.deepEqual(s, [{ a: "1" }]); assert.deepEqual(view(s), [["a", "1"]]); });
test("commit and rollback do nothing with no transaction open", () => { assert.equal(commit(base), base); assert.equal(rollback(base), base); });
