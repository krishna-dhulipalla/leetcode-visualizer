import { newDraft } from "./practice.js";
import { problemPath } from "./problemPaths.js";

const MAX_FRAGMENT = 7500;

export function isReferenceCase(problem, draft) {
  const original = problem.cases[draft.active];
  const active = draft.cases[draft.active];
  return problem.id !== "custom" && original !== undefined &&
    problem.code === draft[draft.mode] && !draft.functionName &&
    draft.compareArg === (problem.compareArg || "") && draft.unordered === !!problem.unordered &&
    active.testcase === original.testcase && active.expectedOutput === original.expectedOutput;
}

// Shared state stays in the fragment, separate from the canonical, indexable URL.
// Whitelist fields so notes, saved drafts and other cases can never hitch a ride.
export function shareURL(base, problem, draft, { includeCode, event, mode, view }) {
  const reference = isReferenceCase(problem, draft);
  if (problem.id === "custom" && !includeCode) return null;
  const url = new URL(problem.id === "custom" ? "./" : problemPath(problem), base);
  const params = new URLSearchParams();
  if (includeCode) {
    const {testcase, expectedOutput} = draft.cases[draft.active];
    params.set("snippet", "1");
    params.set("code", draft[draft.mode]);
    params.set("input", testcase);
    params.set("expected", expectedOutput);
    if (draft.functionName) params.set("entry", draft.functionName);
    if (draft.compareArg) params.set("check", draft.compareArg);
    if (draft.unordered) params.set("unordered", "1");
  } else {
    params.set("example", String(problem.cases[draft.active] ? draft.active + 1 : 1));
  }
  if (reference || includeCode) {
    if (event) params.set("event", String(event));
    if (mode !== "updates") params.set("mode", mode);
    if (view !== problem.visualType) params.set("view", view);
  }
  url.hash = params.toString();
  return url.hash.length <= MAX_FRAGMENT ? url.href : null;
}

export function parseShare(problem, hash) {
  if (!hash || hash.length > MAX_FRAGMENT) return null;
  const params = new URLSearchParams(hash.slice(1));
  const snippet = params.get("snippet") === "1";
  const draft = newDraft(problem);
  if (snippet) {
    if (!params.has("code") || !params.has("input")) return null;
    draft.mode = problem.starter ? "practice" : "example";
    draft[draft.mode] = params.get("code");
    draft.cases = [{testcase: params.get("input"), expectedOutput: params.get("expected") || ""}];
    draft.functionName = params.get("entry") || "";
    draft.compareArg = params.get("check") || "";
    draft.unordered = params.get("unordered") === "1";
  } else {
    const example = Number(params.get("example"));
    if (problem.id === "custom" || !Number.isInteger(example) || example < 1 || example > problem.cases.length) return null;
    // Only bundled source, arguments and settings may be replayed automatically.
    draft.active = example - 1;
  }
  const event = Number(params.get("event"));
  return {
    draft, snippet, mode: params.get("mode"), view: params.get("view"),
    event: Number.isSafeInteger(event) && event > 0 ? event : 0
  };
}
