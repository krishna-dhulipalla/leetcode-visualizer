import { test } from "node:test";
import assert from "node:assert/strict";
import { problems, custom } from "../src/problems.js";
import { newDraft } from "../src/practice.js";
import { parseShare, shareURL } from "../src/share.js";

const base = "https://example.org/leetcode-visualizer/";
const options = {event: 8, mode: "raw", view: "default"};

test("bundled links only run shipped inputs and code", () => {
  for (const problem of problems) {
    const draft = newDraft(problem);
    draft.active = 1;
    draft.notes = "PRIVATE";
    const link = new URL(shareURL(base, problem, draft, options));
    assert.ok(link.href.startsWith(base + "problems/"));
    assert.ok(!link.href.includes("PRIVATE"));
    const parsed = parseShare(problem, link.hash + "&code=EXTERNAL&input=EXTERNAL");
    assert.deepEqual(parsed.draft, {...draft, notes:""});
    assert.equal(parsed.event, 8);
    assert.equal(parsed.snippet, false);
  }
});

test("rejects invalid fragments and limits URL size", () => {
  for (const hash of ["#example=0", "#example=4", "#example=2.1", "#snippet=1", "#example=2" + "x".repeat(7500)]) {
    assert.equal(parseShare(problems[1], hash), null);
  }
  const draft = newDraft(custom);
  assert.equal(shareURL(base, custom, draft, options), null);
  draft.example = "x".repeat(8000);
  assert.equal(shareURL(base, custom, draft, {...options,includeCode:true}), null);
});

test("custom sharing includes only one case with its settings", () => {
  const draft = newDraft(custom);
  draft.cases = [{testcase:"PRIVATE",expectedOutput:"123"}, {testcase:"[1, 2]",expectedOutput:"[2,1]"}];
  Object.assign(draft, {active:1, notes:"PRIVATE", functionName:"solve", compareArg:"nums", unordered:true});
  const url = new URL(shareURL(base, custom, draft, {...options,includeCode:true}));
  assert.equal(url.search, "");
  assert.equal(url.pathname, "/leetcode-visualizer/");
  assert.ok(!url.href.includes("PRIVATE"));
  const shared = parseShare(custom, url.hash);
  assert.equal(shared.snippet, true);
  assert.deepEqual(shared.draft.cases, [draft.cases[1]]);
  assert.equal(shared.draft.compareArg, "nums");
  assert.equal(shared.draft.functionName, "solve");
  assert.equal(shared.draft.unordered, true);
});
