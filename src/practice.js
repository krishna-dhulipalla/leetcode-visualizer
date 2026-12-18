export const MAX_CASES = 10;

export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("lc-v2:" + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem("lc-v2:" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function newDraft(problem) {
  return {
    example: problem.code, practice: problem.starter || "", mode: "example",
    functionName: "", unordered: !!problem.unordered, compareArg: problem.compareArg || "", cases: problem.cases,
    notes: "", active: 0
  };
}

export function loadDraft(problem) {
  const saved = read(problem.id, null);
  const base = newDraft(problem);
  if (!saved || !Array.isArray(saved.cases) || !saved.cases.length || saved.cases.length > MAX_CASES ||
      !saved.cases.every(c => typeof c?.testcase === "string" && typeof c.expectedOutput === "string") ||
      !Number.isInteger(saved.active) || !saved.cases[saved.active] ||
      !["example", "practice"].includes(saved.mode) ||
      Object.keys(base).some(k => typeof base[k] !== typeof saved[k])) return base;
  return saved;
}

export function verdict(trace) {
  if (!trace) return "";
  if (!trace.ok) return "Error";
  return trace.matches === null ? "Ran" : trace.matches ? "Pass" : "Fail";
}

export function changes(current = {}, previous = {}) {
  const names = new Set([...Object.keys(current), ...Object.keys(previous)]);
  return [...names].filter(key => JSON.stringify(current[key]) !== JSON.stringify(previous[key]));
}

// Python reports a line before running it. Compare to the preceding snapshot
// in this invocation, never a recursive child or a different call.
export function annotateFrames(frames) {
  const last = new Map();
  return frames.map((frame, rawIndex) => {
    const previous = last.get(frame.callId);
    last.set(frame.callId, frame);
    const changed = previous ? changes(frame.locals, previous.locals) : [];
    const returned = frame.event === "return";
    const source = changed.length && !returned ? previous : frame;
    return {
      ...frame, rawIndex, changed, previous, displayLine: source.line, displayLineText: source.lineText,
      displayMode: returned ? "return" : !previous ? "initial" : changed.length ? "update" : "line"
    };
  });
}

export function filterFrames(frames, mode, breaks) {
  if (mode === "raw") return frames.map(frame => ({ ...frame, displayLine: frame.line, displayLineText: frame.lineText }));
  return frames.filter((frame, index) =>
    index === frames.length - 1 || frame.displayMode !== "line" || breaks.includes(frame.displayLine) ||
    (mode === "flow" && /^(if|elif|else|for|while|return|break|continue)\b/.test(frame.lineText.trim()))
  );
}

export function closestStep(frames, rawIndex) {
  const next = frames.findIndex(frame => frame.rawIndex >= rawIndex);
  return next < 0 ? Math.max(0, frames.length - 1) : next;
}
