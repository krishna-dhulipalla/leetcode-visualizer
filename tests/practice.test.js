import { test } from "node:test";
import assert from "node:assert/strict";
import { annotateFrames, filterFrames, closestStep, loadDraft, newDraft, verdict } from "../src/practice.js";
import { problems } from "../src/problems.js";

test("returning from a helper compares variables against the caller", () => {
  const trace = annotateFrames([
    { callId: 1, line: 3, locals: {x: 1} },
    { callId: 2, line: 8, locals: {x: 9} },
    { callId: 2, line: 9, locals: {x: 9}, event: "return" },
    { callId: 1, line: 4, locals: {x: 1, y: 9} }
  ]);
  assert.deepEqual(trace[1].changed, []);
  assert.deepEqual(trace[3].changed, ["y"]);
  assert.equal(trace[3].displayLine, 3);
  assert.equal(filterFrames(trace, "raw", [])[3].displayLine, 4);
});

test("updates retain explicitly marked lines, and a raw jump selects the exact event", () => {
  const trace = annotateFrames([1, 2, 3, 4].map(line => ({ callId: 1, line, locals: {} })));
  const visible = filterFrames(trace, "updates", [3]);
  assert.deepEqual(visible.map(f => f.line), [1,3,4]);
  assert.equal(closestStep(visible, 2), 1);
  assert.equal(closestStep(trace, 1), 1);
});

test("storage restrictions and corrupt drafts fall back to an editable example", () => {
  const p = problems[0];
  for (const data of ["{", '{"cases":[{}]}', '{"active":10,"cases":[]}']) {
    globalThis.localStorage = {getItem: () => data};
    assert.deepEqual(loadDraft(p), newDraft(p));
  }
  globalThis.localStorage = {getItem: () => {throw new Error("unavailable");}};
  assert.deepEqual(loadDraft(p), newDraft(p));
  delete globalThis.localStorage;
});

test("ungraded output is distinct from both passing and failing", () => {
  assert.equal(verdict({ok:true, matches:null}), "Ran");
  assert.equal(verdict({ok:true, matches:false}), "Fail");
  assert.equal(verdict({ok:false}), "Error");
});
