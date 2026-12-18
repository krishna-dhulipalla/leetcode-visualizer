import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { problems } from "../src/problems.js";

const inputs = problems.flatMap(({code, cases, compareArg, unordered, id}) =>
  cases.map(item => ({...item, code, compareArg, unordered, id})));
const run = spawnSync("python3", ["-c", `
from server.python_trace_runner import trace_response
import sys, json
for payload in json.load(sys.stdin):
    result = trace_response(payload)
    print(json.dumps([result.get("matches"), result.get("outputText") or result.get("error")]))
`], {input:JSON.stringify(inputs), encoding:"utf8"});
assert.equal(run.status, 0, run.stderr);
const results = run.stdout.trim().split("\n").map(line => JSON.parse(line));
inputs.forEach((item, index) => {
  test(`${item.id} · ${item.testcase}`, () => {
    const [matches, actual] = results[index];
    assert.equal(matches, true, `Expected ${item.expectedOutput}, got ${actual}`);
  });
});
