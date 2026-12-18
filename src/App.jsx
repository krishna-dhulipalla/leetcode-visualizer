import React, { useEffect, useMemo, useRef, useState } from "react";
import { cancelPendingRun, runTraceInBrowser, stopRunner } from "./pyodideRunner.js";
import { problems, custom } from "./problems.js";
import ShareDialog from "./ShareDialog.jsx";
import { parseShare } from "./share.js";
import { problemPath } from "./problemPaths.js";
import { Guide, Library } from "./Lessons.jsx";
import { MAX_CASES, read, save, loadDraft, verdict, annotateFrames, filterFrames, closestStep } from "./practice.js";

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 5h4v14H7zm6 0h4v14h-4z" />
    </svg>
  );
}

function StepBackIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 6h2v12H7zm12 0v12l-9-6z" />
    </svg>
  );
}

function StepForwardIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 6h2v12h-2zM5 6v12l9-6z" />
    </svg>
  );
}

function RunIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 6.8v10.4L17 12z" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7.1 7.1A7 7 0 1 1 5 12H3a9 9 0 1 0 2.64-6.36L3 3v7h7z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 .5A11.5 11.5 0 0 0 8.36 22.9c.58.11.79-.25.79-.56v-2.02c-3.22.7-3.9-1.39-3.9-1.39-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.16.08 1.78 1.2 1.78 1.2 1.04 1.77 2.72 1.26 3.38.96.11-.75.41-1.26.74-1.55-2.57-.29-5.27-1.28-5.27-5.72 0-1.26.45-2.3 1.19-3.11-.12-.29-.52-1.47.11-3.07 0 0 .98-.31 3.18 1.19A10.98 10.98 0 0 1 12 6.03c.98 0 1.96.13 2.88.39 2.2-1.5 3.17-1.19 3.17-1.19.64 1.6.24 2.78.12 3.07.74.81 1.18 1.85 1.18 3.11 0 4.45-2.71 5.43-5.29 5.71.42.36.79 1.08.79 2.18v3.04c0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .5z" />
    </svg>
  );
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function valueLabel(value) {
  if (value === undefined || value === null) return "undefined";
  if (value.label !== undefined) return value.label;
  if (["linked-list", "tree", "set"].includes(value.type)) {
    const end = value.cycleTo != null ? " ↩ " + value.cycleTo : "";
    return "[" + value.value.map(valueLabel).join(", ") + "]" + end;
  }
  if (value.type === "array" || value.type === "tuple") {
    return `[${value.value.map(valueLabel).join(", ")}]`;
  }
  if (value.type === "map") {
    return `{${value.value.map((entry) => `${valueLabel(entry.key)}: ${valueLabel(entry.value)}`).join(", ")}}`;
  }
  return String(value.value ?? "undefined");
}

function stableValue(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const TRACE_MODES = {
  updates: "updates",
  flow: "flow",
  raw: "raw"
};

const TRACE_MODE_OPTIONS = [
  { value: TRACE_MODES.updates, label: "Updates" },
  { value: TRACE_MODES.flow, label: "Flow" },
  { value: TRACE_MODES.raw, label: "Raw" }
];

const VISUALIZATION_TYPES = {
  default: "default",
  pointers: "pointers",
  window: "window",
  tree: "tree",
  graph: "graph",
  grid: "grid",
  linked: "linked",
  dp: "dp"
};

const VISUALIZATION_OPTIONS = [
  { value: VISUALIZATION_TYPES.default, label: "Default" },
  { value: VISUALIZATION_TYPES.pointers, label: "Two pointers" },
  { value: VISUALIZATION_TYPES.window, label: "Sliding window" },
  { value: VISUALIZATION_TYPES.tree, label: "Tree" },
  { value: VISUALIZATION_TYPES.linked, label: "Linked list" },
  { value: VISUALIZATION_TYPES.grid, label: "Grid DFS" },
  { value: VISUALIZATION_TYPES.graph, label: "Graph" },
  { value: VISUALIZATION_TYPES.dp, label: "DP table" }
];

const PYTHON_KEYWORDS = new Set([
  "and",
  "as",
  "assert",
  "break",
  "class",
  "continue",
  "def",
  "del",
  "elif",
  "else",
  "except",
  "False",
  "finally",
  "for",
  "from",
  "global",
  "if",
  "import",
  "in",
  "is",
  "lambda",
  "None",
  "nonlocal",
  "not",
  "or",
  "pass",
  "raise",
  "return",
  "True",
  "try",
  "while",
  "with",
  "yield"
]);

const PYTHON_TOKEN_PATTERN =
  /("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#.*|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b)/g;

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function highlightPythonLine(line) {
  PYTHON_TOKEN_PATTERN.lastIndex = 0;
  let output = "";
  let cursor = 0;
  let match = PYTHON_TOKEN_PATTERN.exec(line);

  while (match) {
    const token = match[0];
    output += escapeHtml(line.slice(cursor, match.index));

    let className = "";
    if (token.startsWith("#")) {
      className = "syntax-comment";
    } else if (token.startsWith("\"") || token.startsWith("'")) {
      className = "syntax-string";
    } else if (/^\d/.test(token)) {
      className = "syntax-number";
    } else if (PYTHON_KEYWORDS.has(token)) {
      className = "syntax-keyword";
    }

    output += className ? `<span class="${className}">${escapeHtml(token)}</span>` : escapeHtml(token);
    cursor = match.index + token.length;
    match = PYTHON_TOKEN_PATTERN.exec(line);
  }

  output += escapeHtml(line.slice(cursor));
  return output || " ";
}

function highlightPython(code) {
  return code.split("\n").map(highlightPythonLine).join("\n");
}

function editableTarget(target) {
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName) || target?.isContentEditable;
}

function useTracePlayback(frames, breaks) {
  const [rawIndex, setRaw] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const step = closestStep(frames, rawIndex);
  const end = frames.length - 1;

  const seekRaw = (index) => {
    setIsPlaying(false);
    setRaw(index);
  };
  const setStep = index => seekRaw(frames[clamp(index, 0, end)]?.rawIndex ?? 0);
  function togglePlay() {
    if (!isPlaying && step === end) setRaw(0);
    setIsPlaying(!isPlaying);
  }
  useEffect(() => {
    if (!isPlaying || step >= end) return;
    const timer = setTimeout(() => {
      const next = frames[step + 1];
      setRaw(next.rawIndex);
      if (step + 1 === end || breaks.includes(next.displayLine)) setIsPlaying(false);
    }, 650 / speed);
    return () => clearTimeout(timer);
  }, [frames, isPlaying, step, end, speed, breaks]);
  return { step, setStep, seekRaw, isPlaying, setIsPlaying, togglePlay, speed, setSpeed };
}

function categorizeVariables(locals = {}) {
  const groups = {
    arrays: [],
    trees: [],
    maps: [],
    sets: [],
    scalars: [],
    objects: []
  };

  Object.entries(locals).forEach(([name, value]) => {
    if (["array", "tuple", "linked-list"].includes(value.type)) {
      groups.arrays.push({ name, value });
    } else if (value.type === "tree") {
      groups.trees.push({ name, value });
    } else if (value.type === "map") {
      groups.maps.push({ name, value });
    } else if (value.type === "set") {
      groups.sets.push({ name, value });
    } else if (["scalar", "none"].includes(value.type)) {
      groups.scalars.push({ name, value });
    } else {
      groups.objects.push({ name, value });
    }
  });

  return groups;
}

function changedCellKeys(currentValue, previousValue) {
  const changed = new Set();
  const currentItems = currentValue?.value || [];
  const previousItems = previousValue?.value || [];
  const length = Math.max(currentItems.length, previousItems.length);
  for (let index = 0; index < length; index += 1) {
    if (stableValue(currentItems[index]) !== stableValue(previousItems[index])) {
      changed.add(String(index));
    }
  }
  return changed;
}

function changedMatrixCellKeys(currentVariable, previousVariable) {
  const changed = new Set();
  const currentRows = matrixRows(currentVariable);
  const previousRows = matrixRows(previousVariable);
  const rowCount = Math.max(currentRows.length, previousRows.length);

  for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
    const currentRow = currentRows[rowIndex] || [];
    const previousRow = previousRows[rowIndex] || [];
    const colCount = Math.max(currentRow.length, previousRow.length);
    for (let colIndex = 0; colIndex < colCount; colIndex += 1) {
      if (stableValue(currentRow[colIndex]) !== stableValue(previousRow[colIndex])) {
        changed.add(`${rowIndex},${colIndex}`);
      }
    }
  }

  return changed;
}

function localVariables(locals = {}) {
  return Object.entries(locals).map(([name, value]) => ({ name, value }));
}

function scalarInteger(variable) {
  const value = variable?.value;
  return value?.type === "scalar" && Number.isInteger(value.value) ? value.value : null;
}

function sequenceItems(variable) {
  const value = variable?.value;
  if (!value) return [];
  if (["array", "tuple", "linked-list"].includes(value.type)) return value.value || [];
  if (value.type === "scalar" && typeof value.value === "string") {
    return [...value.value].map((character) => ({ type: "scalar", value: character, label: JSON.stringify(character) }));
  }
  return [];
}

function isSequenceVariable(variable) {
  return sequenceItems(variable).length > 0 || ["array", "tuple", "linked-list"].includes(variable?.value?.type);
}

function isTreeVariable(variable) {
  return variable?.value?.type === "tree";
}

function treeNodes(variable) {
  const explicitNodes = variable?.value?.nodes;
  if (Array.isArray(explicitNodes)) return explicitNodes;

  const levelValues = variable?.value?.value || [];
  if (!levelValues.length) return [];

  // BFS reconstruction: iterate non-null nodes and assign children in order.
  // The 2*i+1 / 2*i+2 formula only works for complete binary trees;
  // LeetCode arrays like [1,2,3,null,null,4,null,5] need BFS assignment.
  const nodes = levelValues.map((value, index) =>
    isNullSerialized(value) ? null : { id: index, value, left: null, right: null }
  );

  let childCursor = 1;
  for (let i = 0; i < levelValues.length && childCursor < levelValues.length; i++) {
    if (nodes[i] === null) continue;
    // assign left child
    if (childCursor < levelValues.length) {
      nodes[i].left = nodes[childCursor] ? childCursor : null;
      childCursor++;
    }
    // assign right child
    if (childCursor < levelValues.length) {
      nodes[i].right = nodes[childCursor] ? childCursor : null;
      childCursor++;
    }
  }

  return nodes.filter(Boolean);
}

function matrixRows(variable) {
  const rows = variable?.value?.value;
  if (!Array.isArray(rows)) return [];
  if (!rows.every((row) => ["array", "tuple"].includes(row?.type) && Array.isArray(row.value))) return [];
  return rows.map((row) => row.value);
}

function isTableVariable(variable) {
  if (matrixRows(variable).length > 0) return true;
  return ["dp", "memo", "table"].includes(variable?.name) && sequenceItems(variable).length > 0;
}

function isGraphVariable(variable) {
  return variable?.value?.type === "map" || matrixRows(variable).length > 0;
}

function variableByName(locals, name) {
  if (!name) return null;
  const value = locals?.[name];
  return value ? { name, value } : null;
}

function buildVisualizationChoices(locals = {}, traceArgs = {}) {
  const variables = localVariables(locals);
  const scalars = variables.filter((variable) => scalarInteger(variable) !== null);

  // Include tree variables from the original function arguments too,
  // since during recursion the local `root` is often a single subtree node.
  const localTrees = variables.filter(isTreeVariable);
  const argTrees = localVariables(traceArgs).filter(isTreeVariable);
  const treeNames = new Set(localTrees.map((t) => t.name));
  const allTrees = [...localTrees, ...argTrees.filter((t) => !treeNames.has(t.name))];

  return {
    sequences: variables.filter(isSequenceVariable),
    scalars,
    trees: allTrees,
    graphs: variables.filter(isGraphVariable),
    tables: variables.filter(isTableVariable)
  };
}

function evaluateIndexExpression(expression, locals = {}) {
  const compact = expression.replace(/\s+/g, "");
  if (!compact || !/^[A-Za-z0-9_+\-]+$/.test(compact)) return null;
  const terms = compact.match(/[+-]?(?:[A-Za-z_]\w*|\d+)/g);
  if (!terms || terms.join("") !== compact) return null;

  let total = 0;
  for (const term of terms) {
    const sign = term.startsWith("-") ? -1 : 1;
    const raw = term.replace(/^[+-]/, "");
    if (/^\d+$/.test(raw)) {
      total += sign * Number(raw);
      continue;
    }
    const variable = variableByName(locals, raw);
    const value = scalarInteger(variable);
    if (value === null) return null;
    total += sign * value;
  }
  return total;
}

function valueMatches(a, b) {
  return stableValue(a) === stableValue(b) || valueLabel(a) === valueLabel(b);
}

function addHighlight(map, name, key) {
  if (!name || key === null || key === undefined) return;
  if (!map.has(name)) map.set(name, new Set());
  map.get(name).add(String(key));
}

function directSubscriptHighlights(lineText = "", locals = {}) {
  const highlights = new Map();
  localVariables(locals).forEach((variable) => {
    if (!isSequenceVariable(variable)) return;
    const pattern = new RegExp(`\\b${escapeRegExp(variable.name)}\\s*((?:\\[[^\\]]+\\])+)`, "g");
    let match = pattern.exec(lineText);
    while (match) {
      const indexes = [...match[1].matchAll(/\[([^\]]+)\]/g)]
        .map((part) => evaluateIndexExpression(part[1], locals))
        .filter((index) => index !== null);
      if (indexes.length) {
        addHighlight(highlights, variable.name, indexes.join(","));
      }
      match = pattern.exec(lineText);
    }
  });
  return highlights;
}

function directIterationHighlights(lineText = "", locals = {}) {
  const sequenceHighlights = new Map();
  const entryHighlights = new Map();
  const match = lineText.trim().match(/^for\s+([A-Za-z_]\w*)\s+in\s+([A-Za-z_]\w*)\s*:/);
  if (!match) return { sequenceHighlights, entryHighlights };

  const [, itemName, collectionName] = match;
  const itemValue = locals[itemName];
  const collection = variableByName(locals, collectionName);
  if (!itemValue || !collection) return { sequenceHighlights, entryHighlights };

  const items = sequenceItems(collection);
  if (items.length) {
    const matches = items.map((value, index) => ({ value, index })).filter((item) => valueMatches(item.value, itemValue));
    if (matches.length === 1) addHighlight(sequenceHighlights, collectionName, matches[0].index);
  } else if (collection.value.type === "set") {
    const matches = (collection.value.value || []).map((value, index) => ({ value, index })).filter((item) => valueMatches(item.value, itemValue));
    if (matches.length === 1) addHighlight(entryHighlights, collectionName, matches[0].index);
  } else if (collection.value.type === "map") {
    const matches = (collection.value.value || [])
      .map((entry, index) => ({ entry, index }))
      .filter((item) => valueMatches(item.entry.key, itemValue));
    if (matches.length === 1) addHighlight(entryHighlights, collectionName, matches[0].index);
  }

  return { sequenceHighlights, entryHighlights };
}

function highlightCollectionValue(collection, itemValue, sequenceHighlights, entryHighlights) {
  const items = sequenceItems(collection);
  if (items.length) {
    const matches = items.map((value, index) => ({ value, index })).filter((item) => valueMatches(item.value, itemValue));
    if (matches.length === 1) addHighlight(sequenceHighlights, collection.name, matches[0].index);
  } else if (collection.value.type === "set") {
    const matches = (collection.value.value || []).map((value, index) => ({ value, index })).filter((item) => valueMatches(item.value, itemValue));
    if (matches.length === 1) addHighlight(entryHighlights, collection.name, matches[0].index);
  } else if (collection.value.type === "map") {
    const matches = (collection.value.value || [])
      .map((entry, index) => ({ entry, index }))
      .filter((item) => valueMatches(item.entry.key, itemValue));
    if (matches.length === 1) addHighlight(entryHighlights, collection.name, matches[0].index);
  }
}

function loopContextHighlights(loops = [], locals = {}) {
  const sequenceHighlights = new Map();
  const entryHighlights = new Map();

  loops.forEach((loop) => {
    const collection = variableByName(locals, loop.collectionName);
    if (!collection) return;

    if (loop.iteratorKind === "rangeLen") {
      const index = scalarInteger(variableByName(locals, loop.indexName));
      if (index !== null && index >= 0 && index < sequenceItems(collection).length) {
        addHighlight(sequenceHighlights, collection.name, index);
      }
      return;
    }

    if (loop.iteratorKind === "enumerate") {
      const index = scalarInteger(variableByName(locals, loop.indexName));
      if (index !== null && index >= 0 && index < sequenceItems(collection).length) {
        addHighlight(sequenceHighlights, collection.name, index);
        return;
      }
      const itemValue = locals[loop.itemName];
      if (itemValue) highlightCollectionValue(collection, itemValue, sequenceHighlights, entryHighlights);
      return;
    }

    if (loop.iteratorKind === "direct") {
      const itemName = loop.targetNames?.[0];
      const itemValue = locals[itemName];
      if (itemValue) highlightCollectionValue(collection, itemValue, sequenceHighlights, entryHighlights);
    }
  });

  return { sequenceHighlights, entryHighlights };
}

function mergeHighlightMaps(target, source) {
  source.forEach((keys, name) => {
    keys.forEach((key) => addHighlight(target, name, key));
  });
}

function activeLoopStack(controlFlow = [], lineNumber) {
  if (!lineNumber) return [];
  return controlFlow
    .filter((item) => item.type && lineNumber >= item.line && lineNumber <= item.endLine)
    .sort((a, b) => (a.line - b.line) || (a.column - b.column));
}

function buildActiveHighlights(frame, activeLoops = []) {
  const lineText = frame?.displayLineText || frame?.lineText || "";
  const locals = frame?.locals || {};
  const sequenceHighlights = directSubscriptHighlights(lineText, locals);
  const entryHighlights = new Map();
  const iteration = directIterationHighlights(lineText, locals);
  const loopHighlights = loopContextHighlights(activeLoops, locals);

  mergeHighlightMaps(sequenceHighlights, iteration.sequenceHighlights);
  mergeHighlightMaps(sequenceHighlights, loopHighlights.sequenceHighlights);
  mergeHighlightMaps(entryHighlights, iteration.entryHighlights);
  mergeHighlightMaps(entryHighlights, loopHighlights.entryHighlights);

  return {
    sequences: sequenceHighlights,
    entries: entryHighlights
  };
}

function selectRole(options, selectedName, preferredNames = [], allowEmpty = false) {
  if (allowEmpty && selectedName === "") return "";
  if (selectedName && options.some((option) => option.name === selectedName)) return selectedName;
  const preferred = preferredNames.find((name) => options.some((option) => option.name === name));
  return preferred || (allowEmpty ? "" : options[0]?.name || "");
}

function resolveVisualizationRoles(type, roles, choices) {
  if (type === VISUALIZATION_TYPES.pointers) {
    return {
      sequence: selectRole(choices.sequences, roles.sequence, ["nums", "arr", "piles", "s"]),
      pointerA: selectRole(choices.scalars, roles.pointerA, ["left", "l", "slow", "write", "start", "i"], true),
      pointerB: selectRole(choices.scalars, roles.pointerB, ["right", "r", "fast", "read", "end", "j", "mid"], true)
    };
  }
  if (type === VISUALIZATION_TYPES.window) {
    return {
      sequence: selectRole(choices.sequences, roles.sequence, ["s", "nums", "arr"]),
      start: selectRole(choices.scalars, roles.start, ["left", "l", "start", "i"]),
      end: selectRole(choices.scalars, roles.end, ["right", "r", "end", "j"])
    };
  }
  if (type === VISUALIZATION_TYPES.tree) {
    return {
      tree: selectRole(choices.trees, roles.tree, ["root", "tree"])
    };
  }
  if (type === VISUALIZATION_TYPES.graph) {
    return {
      graph: selectRole(choices.graphs, roles.graph, ["graph", "adj", "adjacency"]),
      active: selectRole(choices.scalars, roles.active, ["node", "cur", "current", "u", "v"], true)
    };
  }
  if (type === VISUALIZATION_TYPES.dp) {
    return {
      table: selectRole(choices.tables, roles.table, ["dp", "memo", "table"]),
      index: selectRole(choices.scalars, roles.index, ["i", "j", "amount", "idx", "index"], true),
      row: selectRole(choices.scalars, roles.row, ["i", "row", "r"], true),
      col: selectRole(choices.scalars, roles.col, ["j", "col", "c"], true)
    };
  }
  return {};
}

function CodeEditor({ code, setCode, currentLine, errorLine, breaks, toggleBreak, children }) {
  const gutterRef = useRef(null);
  const syntaxRef = useRef(null);
  const lineHighlightRef = useRef(null);
  const textareaRef = useRef(null);
  const highlightedCode = useMemo(() => highlightPython(code), [code]);
  const sourceLength = code.split("\n").length;
  const lineCount = Math.max(sourceLength, 18);
  const lines = Array.from({ length: lineCount }, (_, index) => index + 1);
  const syncGutterScroll = (event) => {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = event.currentTarget.scrollTop;
    }
    if (lineHighlightRef.current) {
      lineHighlightRef.current.scrollTop = event.currentTarget.scrollTop;
      lineHighlightRef.current.scrollLeft = event.currentTarget.scrollLeft;
    }
    if (syntaxRef.current) {
      syntaxRef.current.scrollTop = event.currentTarget.scrollTop;
      syntaxRef.current.scrollLeft = event.currentTarget.scrollLeft;
    }
  };
  useEffect(() => {
    const editor = textareaRef.current;
    const line = currentLine || errorLine;
    if (!line) return;
    const y = (line - 1) * parseFloat(getComputedStyle(editor).lineHeight);
    if (y < editor.scrollTop || y + 32 > editor.scrollTop + editor.clientHeight) {
      editor.scrollTop = Math.max(0, y - editor.clientHeight / 2);
    }
  }, [currentLine, errorLine]);
  const restoreSelection = (start, end) => {
    window.requestAnimationFrame(() => {
      textareaRef.current?.setSelectionRange(start, end);
    });
  };
  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      const {selectionStart: start, selectionEnd: end} = event.currentTarget;
      const line = code.slice(0, start).split("\n").at(-1);
      const indent = line.match(/^[ \t]*/)[0] + (line.trimEnd().endsWith(":") ? "    " : "");
      event.preventDefault();
      setCode(code.slice(0, start) + "\n" + indent + code.slice(end));
      restoreSelection(start + indent.length + 1, start + indent.length + 1);
      return;
    }
    if (event.key !== "Tab") return;

    event.preventDefault();
    const textarea = event.currentTarget;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const indent = "    ";

    if (start === end && !event.shiftKey) {
      setCode(`${code.slice(0, start)}${indent}${code.slice(end)}`);
      restoreSelection(start + indent.length, start + indent.length);
      return;
    }

    const lineStart = start === 0 ? 0 : code.lastIndexOf("\n", start - 1) + 1;
    const nextBreak = code.indexOf("\n", end);
    const lineEnd = nextBreak === -1 ? code.length : nextBreak;
    const block = code.slice(lineStart, lineEnd);
    const linesInBlock = block.split("\n");

    if (event.shiftKey) {
      let removedBeforeSelection = 0;
      let removedTotal = 0;
      const unindented = linesInBlock.map((line, index) => {
        const removeCount = line.startsWith(indent) ? indent.length : line.startsWith("\t") ? 1 : 0;
        if (index === 0) removedBeforeSelection = removeCount;
        removedTotal += removeCount;
        return line.slice(removeCount);
      }).join("\n");
      setCode(`${code.slice(0, lineStart)}${unindented}${code.slice(lineEnd)}`);
      restoreSelection(Math.max(lineStart, start - removedBeforeSelection), Math.max(lineStart, end - removedTotal));
      return;
    }

    const indented = linesInBlock.map((line) => `${indent}${line}`).join("\n");
    setCode(`${code.slice(0, lineStart)}${indented}${code.slice(lineEnd)}`);
    restoreSelection(start + indent.length, end + indent.length * linesInBlock.length);
  };

  return (
    <section className="panel code-panel">
      {children}
      <div className="editor-shell">
        <div className="line-gutter" ref={gutterRef}>
          {lines.map((line) => (
            <button type="button" disabled={line > sourceLength}
              key={line} aria-label={`Breakpoint on line ${line}`} aria-pressed={breaks.includes(line)}
              title="Toggle playback breakpoint" onClick={() => toggleBreak(line)}
              className={`${line === currentLine ? "active-line" : ""} ${line === errorLine ? "error-line" : ""}`}
            >
              {line}
            </button>
          ))}
        </div>
        <div className="code-input-wrap">
          <div className="line-highlight-layer" ref={lineHighlightRef} aria-hidden="true">
            {lines.map((line) => (
              <div
                key={line}
                className={`${line === currentLine ? "active-code-line" : ""} ${line === errorLine ? "error-code-line" : ""}`}
              />
            ))}
          </div>
          <pre className="syntax-layer" ref={syntaxRef} aria-hidden="true" dangerouslySetInnerHTML={{ __html: highlightedCode }} />
          <textarea
            ref={textareaRef}
            spellCheck="false"
            wrap="off"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={handleKeyDown}
            onScroll={syncGutterScroll}
            aria-label="Python solution code"
          />
        </div>
      </div>
    </section>
  );
}

function ArrayValue({ variable, changed, previousValue, activeKeys = new Set() }) {
  const items = variable.value.value || [];
  const rows = matrixRows(variable);
  const cycleTo = variable.value.cycleTo;
  const changedKeys = rows.length ? changedMatrixCellKeys(variable, previousValue ? { name: variable.name, value: previousValue } : null) : changedCellKeys(variable.value, previousValue);

  const cellClassName = (key) =>
    `array-cell ${activeKeys.has(key) ? "active-cell" : ""} ${changedKeys.has(key) ? "changed-cell" : ""}`;

  return (
    <div className={`array-block ${changed ? "changed" : ""}`}>
      <div className="variable-title">
        <span>{variable.name}</span>
        <small>{rows.length ? `${rows.length} rows` : variable.value.type === "linked-list" ? "linked list" : `${items.length} items`}</small>
      </div>
      {rows.length ? (
        <div className="matrix-cells">
          {rows.map((row, rowIndex) => (
            <div className="matrix-row" key={`${variable.name}-${rowIndex}`}>
              <div className="array-index">[{rowIndex}]</div>
              {row.map((cell, colIndex) => {
                const key = `${rowIndex},${colIndex}`;
                return (
                  <div className="array-cell-wrap" key={key}>
                    <div className={cellClassName(key)}>{valueLabel(cell)}</div>
                    <div className="array-index">[{colIndex}]</div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <div className="array-cells">
          {items.length === 0 ? (
          <span className="empty-state">(empty)</span>
          ) : (
            items.map((item, index) => (
              <div className="array-cell-wrap" key={`${variable.name}-${index}`}>
                <div className={cellClassName(String(index))}>{valueLabel(item)}</div>
                <div className="array-index">[{index}]</div>
              </div>
            ))
          )}
        </div>
      )}
      {cycleTo !== null && cycleTo !== undefined && <div className="cycle-note">cycle points to index {cycleTo}</div>}
    </div>
  );
}

function TreeValue({ variable, changed }) {
  const nodes = treeNodes(variable);
  const root = nodes[0];

  return (
    <div className={`tree-block ${changed ? "changed" : ""}`}>
      <div className="variable-title">
        <span>{variable.name}</span>
        <small>{nodes.length} nodes</small>
      </div>
      {root ? (
        <div className="tree-summary">
          <span>root</span>
          <strong>{valueLabel(root.value)}</strong>
        </div>
      ) : (
        <span className="empty-state">(empty tree)</span>
      )}
    </div>
  );
}

function scalarChangeDisplay(name, value, previousLocals, changed) {
  if (!changed.has(name) || !["scalar", "none"].includes(value.type)) return valueLabel(value);
  const previousValue = previousLocals?.[name];
  if (previousValue === undefined) return `new: ${valueLabel(value)}`;
  return `${valueLabel(previousValue)} -> ${valueLabel(value)}`;
}

function ScalarsPanel({ variables, changed, previousLocals = {} }) {
  return (
    <div className="value-list">
      {variables.length === 0 ? (
        <span className="empty-state">(empty)</span>
      ) : (
        variables.map(({ name, value }) => (
          <div className={`value-row ${changed.has(name) ? "changed" : ""}`} key={name}>
            <span>{name}</span>
            <strong>{scalarChangeDisplay(name, value, previousLocals, changed)}</strong>
          </div>
        ))
      )}
    </div>
  );
}

function MapPanel({ variables, changed, activeEntries = new Map() }) {
  if (!variables.length) return <span className="empty-state">(empty)</span>;

  return (
    <div className="map-stack">
      {variables.map(({ name, value }) => {
        const activeKeys = activeEntries.get(name) || new Set();
        return (
          <div className={`map-block ${changed.has(name) ? "changed" : ""}`} key={name}>
            <div className="variable-title">
              <span>{name}</span>
              <small>{value.value.length} entries</small>
            </div>
            {value.value.length === 0 ? (
              <span className="empty-state">(empty)</span>
            ) : (
              value.value.map((entry, index) => (
                <div className={`map-entry ${activeKeys.has(String(index)) ? "active-entry" : ""}`} key={`${name}-${index}`}>
                  <span>{valueLabel(entry.key)}</span>
                  <strong>{valueLabel(entry.value)}</strong>
                </div>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}

function SetPanel({ variables, changed, activeEntries = new Map() }) {
  if (!variables.length) return <span className="empty-state">(empty)</span>;

  return (
    <div className="map-stack">
      {variables.map(({ name, value }) => {
        const activeKeys = activeEntries.get(name) || new Set();
        return (
          <div className={`map-block ${changed.has(name) ? "changed" : ""}`} key={name}>
            <div className="variable-title">
              <span>{name}</span>
              <small>{value.value.length} items</small>
            </div>
            {value.value.length === 0 ? (
              <span className="empty-state">(empty)</span>
            ) : (
              value.value.map((item, index) => (
                <div className={`map-entry ${activeKeys.has(String(index)) ? "active-entry" : ""}`} key={`${name}-${index}`}>
                  <span>{index}</span>
                  <strong>{valueLabel(item)}</strong>
                </div>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}

function RoleSelect({ label, value, options, onChange, optional = false }) {
  return (
    <label className="role-select">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {optional ? <option value="">None</option> : null}
        {!options.length && !optional ? <option value="">No compatible variable</option> : null}
        {options.map((option) => (
          <option key={option.name} value={option.name}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function ActiveFlowPanel({ loops }) {
  return (
    <section className="active-flow-strip" aria-label="Active loop context">
      <span>Active loop</span>
      <div className="active-flow-stack">
        {loops.map((loop, index) => (
          <code className={index === loops.length - 1 ? "current" : ""} key={`${loop.line}-${loop.column}`}>
            {loop.text}
          </code>
        ))}
      </div>
    </section>
  );
}

function VisualizationControls({ type, setType, roles, setRole, choices, resolvedRoles }) {
  const selectedTable = choices.tables.find((option) => option.name === resolvedRoles.table);
  const selectedTableIsMatrix = matrixRows(selectedTable).length > 0;

  return (
    <div className="visual-controls">
      <label className="role-select visual-type-select">
        <span>Visual</span>
        <select value={type} onChange={(event) => setType(event.target.value)}>
          {VISUALIZATION_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      {type === VISUALIZATION_TYPES.pointers ? (
        <>
          <RoleSelect label="Sequence" value={resolvedRoles.sequence} options={choices.sequences} onChange={(value) => setRole("sequence", value)} />
          <RoleSelect label="Pointer A" optional value={resolvedRoles.pointerA} options={choices.scalars} onChange={(value) => setRole("pointerA", value)} />
          <RoleSelect label="Pointer B" value={resolvedRoles.pointerB} options={choices.scalars} onChange={(value) => setRole("pointerB", value)} optional />
        </>
      ) : null}

      {type === VISUALIZATION_TYPES.window ? (
        <>
          <RoleSelect label="Sequence" value={resolvedRoles.sequence} options={choices.sequences} onChange={(value) => setRole("sequence", value)} />
          <RoleSelect label="Start" value={resolvedRoles.start} options={choices.scalars} onChange={(value) => setRole("start", value)} />
          <RoleSelect label="End" value={resolvedRoles.end} options={choices.scalars} onChange={(value) => setRole("end", value)} />
        </>
      ) : null}

      {type === VISUALIZATION_TYPES.tree ? (
        <RoleSelect label="Tree" value={resolvedRoles.tree} options={choices.trees} onChange={(value) => setRole("tree", value)} />
      ) : null}

      {type === VISUALIZATION_TYPES.graph ? (
        <>
          <RoleSelect label="Graph" value={resolvedRoles.graph} options={choices.graphs} onChange={(value) => setRole("graph", value)} />
          <RoleSelect label="Active" value={resolvedRoles.active} options={choices.scalars} onChange={(value) => setRole("active", value)} optional />
        </>
      ) : null}

      {type === VISUALIZATION_TYPES.dp ? (
        <>
          <RoleSelect label="Table" value={resolvedRoles.table} options={choices.tables} onChange={(value) => setRole("table", value)} />
          {selectedTableIsMatrix ? (
            <>
              <RoleSelect label="Row" value={resolvedRoles.row} options={choices.scalars} onChange={(value) => setRole("row", value)} optional />
              <RoleSelect label="Col" value={resolvedRoles.col} options={choices.scalars} onChange={(value) => setRole("col", value)} optional />
            </>
          ) : (
            <RoleSelect label="Index" value={resolvedRoles.index} options={choices.scalars} onChange={(value) => setRole("index", value)} optional />
          )}
        </>
      ) : null}
    </div>
  );
}

function GuidanceMessage({ children }) {
  return <div className="guidance-message">{children}</div>;
}

function SequenceCells({ variable, markers = [], range = null }) {
  const items = sequenceItems(variable);

  if (!variable || !items.length) {
    return <GuidanceMessage>Choose an array, list, linked list, or string sequence.</GuidanceMessage>;
  }

  return (
    <div className="guided-cells">
      {items.map((item, index) => {
        const cellMarkers = markers.filter((marker) => marker.index === index);
        const inRange = range && index >= range.start && index <= range.end;
        return (
          <div className={`guided-cell-wrap ${inRange ? "in-window" : ""}`} key={`${variable.name}-${index}`}>
            <div className="pointer-tags">
              {cellMarkers.map((marker) => (
                <span key={marker.label}>{marker.label}</span>
              ))}
            </div>
            <div className={`guided-cell ${cellMarkers.length ? "pointed" : ""}`}>{valueLabel(item)}</div>
            <div className="array-index">[{index}]</div>
          </div>
        );
      })}
    </div>
  );
}

function PointerVisualization({ locals, roles }) {
  const sequence = variableByName(locals, roles.sequence);
  const pointerA = variableByName(locals, roles.pointerA);
  const pointerB = variableByName(locals, roles.pointerB);
  const itemCount = sequenceItems(sequence).length;
  const markers = [
    pointerA ? { label: roles.pointerA, index: scalarInteger(pointerA) } : null,
    pointerB ? { label: roles.pointerB, index: scalarInteger(pointerB) } : null
  ].filter((marker) => marker && marker.index !== null);
  const outOfRange = markers.filter((marker) => marker.index < 0 || marker.index >= itemCount);

  return (
    <div className="guided-render">
      {outOfRange.length ? (
        <GuidanceMessage>
          {outOfRange.map((marker) => `${marker.label}=${marker.index}`).join(", ")} outside {roles.sequence}; no arrow drawn for those values.
        </GuidanceMessage>
      ) : null}
      <SequenceCells variable={sequence} markers={markers} />
    </div>
  );
}

function WindowVisualization({ locals, roles }) {
  const sequence = variableByName(locals, roles.sequence);
  const startVariable = variableByName(locals, roles.start);
  const endVariable = variableByName(locals, roles.end);
  const start = scalarInteger(startVariable);
  const end = scalarInteger(endVariable);
  const itemCount = sequenceItems(sequence).length;
  const validRange = start !== null && end !== null && start <= end && start >= 0 && end < itemCount ? { start, end } : null;
  const markers = [
    start !== null ? { label: roles.start, index: start } : null,
    end !== null ? { label: roles.end, index: end } : null
  ].filter(Boolean);

  return (
    <div className="guided-render">
      {!validRange ? <GuidanceMessage>Select integer start and end variables to highlight the active window.</GuidanceMessage> : null}
      <SequenceCells variable={sequence} markers={markers} range={validRange} />
    </div>
  );
}

function isNullSerialized(value) {
  return value?.type === "none" || value?.label === "null" || value?.value === null;
}

function TreeVisualization({ locals, roles, traceArgs }) {
  // Try to get the tree from locals first, then fall back to traceArgs
  // for the full tree (during recursion, local `root` is just a subtree node)
  let tree = variableByName(locals, roles.tree);
  let fullTree = variableByName(traceArgs, roles.tree);

  // Decide which to render: prefer the one with more nodes
  const localNodes = treeNodes(tree);
  const argNodes = treeNodes(fullTree);
  const useArgTree = fullTree && argNodes.length > localNodes.length;
  const displayTree = useArgTree ? fullTree : tree;
  const nodes = useArgTree ? argNodes : localNodes;

  // Find which node is currently being visited (for highlighting)
  const cursor = locals.node ?? locals.cur ?? locals[roles.tree];
  const currentIndex = cursor?.nodes?.[0]?.sourceIndex;

  if (!displayTree || !nodes.length) {
    return <GuidanceMessage>Choose a TreeNode variable from the trace.</GuidanceMessage>;
  }

  const byId = new Map(nodes.map((node) => [node.id, node]));
  const positions = new Map();
  let maxDepth = 0;
  const nodeRadius = 18;
  const levelSpacing = 52;
  const width = Math.max(540, 52 * (nodes.length + 1));


  // In-order positions keep a single left or right child on the correct side.
  const placed = new Set();
  let column = 0;
  function place(node, depth) {
    if (!node || placed.has(node.id)) return;
    placed.add(node.id);
    maxDepth = Math.max(maxDepth, depth);
    place(byId.get(node.left), depth + 1);
    positions.set(node.id, {
      x: (++column * width) / (nodes.length + 1),
      y: nodeRadius + 8 + depth * levelSpacing
    });
    place(byId.get(node.right), depth + 1);
  }
  place(nodes[0], 0);
  const height = Math.max(110, nodeRadius * 2 + 16 + maxDepth * levelSpacing);

  const visibleNodes = nodes.filter((node) => positions.has(node.id));
  const edges = visibleNodes.flatMap((node) => {
    const children = [node.left, node.right];
    return children
      .filter((childId) => childId !== null && childId !== undefined && positions.has(childId))
      .map((childId) => ({ from: positions.get(node.id), to: positions.get(childId), key: `${node.id}-${childId}` }));
  });

  return (
    <div className="guided-render tree-render">
      <svg style={{minWidth: Math.max(380, (nodes.length + 1) * 44)}} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${displayTree.name} tree visualization`}>
        {edges.map((edge) => (
          <line key={edge.key} x1={edge.from.x} y1={edge.from.y} x2={edge.to.x} y2={edge.to.y} />
        ))}
        {visibleNodes.map((node) => {
          const position = positions.get(node.id);
          const isCurrent = currentIndex != null && node.sourceIndex === currentIndex;
          return (
            <g key={node.id} transform={`translate(${position.x} ${position.y})`} className={isCurrent ? "tree-node-active" : ""}>
              <circle r={nodeRadius} className={isCurrent ? "active" : ""} />
              <text textAnchor="middle" dominantBaseline="central">{valueLabel(node.value)}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function GraphVisualization({ locals, roles }) {
  const graph = variableByName(locals, roles.graph);
  const active = scalarInteger(variableByName(locals, roles.active));

  if (!graph) {
    return <GuidanceMessage>Choose an adjacency map or adjacency-list variable.</GuidanceMessage>;
  }

  const rows =
    graph.value.type === "map"
      ? graph.value.value.map((entry) => ({ key: valueLabel(entry.key), value: valueLabel(entry.value) }))
      : matrixRows(graph).map((row, index) => ({ key: String(index), value: `[${row.map(valueLabel).join(", ")}]` }));

  return (
    <div className="guided-render graph-render">
      {rows.map((row) => (
        <div className={`graph-row ${active !== null && String(active) === row.key ? "active" : ""}`} key={row.key}>
          <span>{row.key}</span>
          <strong>{row.value}</strong>
        </div>
      ))}
    </div>
  );
}

function DpVisualization({ locals, roles }) {
  const table = variableByName(locals, roles.table);
  const rows = matrixRows(table);
  const oneDimensionalItems = rows.length ? [] : sequenceItems(table);
  const activeRow = scalarInteger(variableByName(locals, roles.row));
  const activeCol = scalarInteger(variableByName(locals, roles.col));
  const activeIndex = scalarInteger(variableByName(locals, roles.index));

  if (!table || (!rows.length && !oneDimensionalItems.length)) {
    return <GuidanceMessage>Choose a 1D or 2D DP variable such as dp, memo, or table.</GuidanceMessage>;
  }

  if (!rows.length) {
    return (
      <div className="guided-render dp-render">
        <div className="dp-row">
          {oneDimensionalItems.map((cell, index) => (
            <div
              className={`dp-cell ${index === activeIndex ? "active-cell" : ""}`}
              key={index}
            >
              <span>{valueLabel(cell)}</span>
              <small>[{index}]</small>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="guided-render dp-render">
      {rows.map((row, rowIndex) => (
        <div className="dp-row" key={rowIndex}>
          {row.map((cell, colIndex) => (
            <div
              className={`dp-cell ${rowIndex === activeRow ? "active-row" : ""} ${colIndex === activeCol ? "active-col" : ""} ${
                rowIndex === activeRow && colIndex === activeCol ? "active-cell" : ""
              }`}
              key={`${rowIndex}-${colIndex}`}
            >
              {valueLabel(cell)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function GridVisualization({ locals }) {
  const rows = matrixRows(variableByName(locals, "grid"));
  const visited = new Set((locals.seen?.type === "set" ? locals.seen.value : [])
    .filter(item => item.type === "tuple").map(item => item.value.map(valueLabel).join(",")));
  if (!rows.length) return <GuidanceMessage>Use a matrix named grid to explore DFS.</GuidanceMessage>;
  return (
    <div className="grid-board">
      {rows.map((row, r) => <div className="dp-row" key={r}>
        {row.map((item, c) => <span key={c}
          className={`dp-cell ${visited.has(`${r},${c}`) ? "visited" : ""} ${locals.r?.value === r && locals.c?.value === c ? "active-cell" : ""}`}>
          {String(item.value)}
        </span>)}
      </div>)}
      <small>Teal cells have been visited. The outline marks (r, c).</small>
    </div>
  );
}

function LinkedVisualization({ locals, traceArgs }) {
  const head = traceArgs?.head;
  if (!head?.indices) return <GuidanceMessage>Use a linked list input named head.</GuidanceMessage>;
  const markers = Object.entries(locals).flatMap(([label, value]) => {
    const sourceIndex = value?.indices?.[0];
    const index = head.indices.indexOf(sourceIndex);
    return index < 0 || sourceIndex == null ? [] : [{ label, index }];
  });
  return <div className="guided-render">
    <small>Original node positions{head.cycleTo != null ? " · tail connects to " + head.cycleTo : ""}</small>
    <SequenceCells variable={{name:"head", value:head}} markers={markers} />
  </div>;
}

function GuidedVisualization({ type, locals, roles, traceArgs }) {
  if (type === VISUALIZATION_TYPES.pointers) return <PointerVisualization locals={locals} roles={roles} />;
  if (type === VISUALIZATION_TYPES.window) return <WindowVisualization locals={locals} roles={roles} />;
  if (type === VISUALIZATION_TYPES.tree) return <TreeVisualization locals={locals} roles={roles} traceArgs={traceArgs} />;
  if (type === VISUALIZATION_TYPES.linked) return <LinkedVisualization locals={locals} traceArgs={traceArgs} />;
  if (type === VISUALIZATION_TYPES.grid) return <GridVisualization locals={locals} />;
  if (type === VISUALIZATION_TYPES.graph) return <GraphVisualization locals={locals} roles={roles} />;
  if (type === VISUALIZATION_TYPES.dp) return <DpVisualization locals={locals} roles={roles} />;
  return null;
}

function Visualization({ frame, previousFrame, controlFlow, traceArgs, visualType, setVisualType, visualRoles, setVisualRoles }) {
  const groups = useMemo(() => categorizeVariables(frame?.locals), [frame]);
  const changed = new Set(frame?.changed || []);
  const lineNumber = frame?.displayLine ?? frame?.line;
  const activeLoops = useMemo(() => activeLoopStack(controlFlow, lineNumber), [controlFlow, lineNumber]);
  const activeHighlights = useMemo(() => buildActiveHighlights(frame, activeLoops), [activeLoops, frame]);
  const visualizationLocals = useMemo(() => ({ ...(traceArgs || {}), ...(frame?.locals || {}) }), [frame, traceArgs]);
  const choices = useMemo(() => buildVisualizationChoices(visualizationLocals, traceArgs), [visualizationLocals, traceArgs]);
  const resolvedRoles = useMemo(() => resolveVisualizationRoles(visualType, visualRoles, choices), [choices, visualRoles, visualType]);
  const setRole = (name, value) => setVisualRoles((current) => ({ ...current, [name]: value }));

  return (
    <div className={`visual-grid ${visualType !== VISUALIZATION_TYPES.default ? "with-guidance" : ""}`}>
      {activeLoops.length > 0 && <ActiveFlowPanel loops={activeLoops} />}

      <section className="guided-panel">
        <VisualizationControls
          type={visualType}
          setType={setVisualType}
          roles={visualRoles}
          setRole={setRole}
          choices={choices}
          resolvedRoles={resolvedRoles}
        />
        {visualType !== VISUALIZATION_TYPES.default ? (
          <GuidedVisualization type={visualType} locals={visualizationLocals} roles={resolvedRoles} traceArgs={traceArgs} />
        ) : null}
      </section>

      <section className="panel data-panel arrays-panel">
        <div className="panel-header">
          <span>{groups.trees.length ? "Arrays / Lists / Trees" : "Arrays / Lists"}</span>
        </div>
        <div className="panel-body">
          {groups.arrays.length === 0 && groups.trees.length === 0 ? (
            <span className="empty-state">(empty)</span>
          ) : (
            <>
              {groups.arrays.map((variable) => (
                <ArrayValue
                  key={variable.name}
                  variable={variable}
                  changed={changed.has(variable.name)}
                  previousValue={previousFrame?.locals?.[variable.name]}
                  activeKeys={activeHighlights.sequences.get(variable.name)}
                />
              ))}
              {groups.trees.map((variable) => (
                <TreeValue key={variable.name} variable={variable} changed={changed.has(variable.name)} />
              ))}
            </>
          )}
        </div>
      </section>

      <section className="panel data-panel">
        <div className="panel-header">
          <span>Scalars</span>
        </div>
        <div className="panel-body">
          <ScalarsPanel variables={[...groups.scalars, ...groups.objects]} changed={changed} previousLocals={previousFrame?.locals} />
        </div>
      </section>

      <section className="panel data-panel">
        <div className="panel-header">
          <span>Maps / Dicts</span>
        </div>
        <div className="panel-body">
          <MapPanel variables={groups.maps} changed={changed} activeEntries={activeHighlights.entries} />
        </div>
      </section>

      <section className="panel data-panel">
        <div className="panel-header">
          <span>Sets</span>
        </div>
        <div className="panel-body">
          <SetPanel variables={groups.sets} changed={changed} activeEntries={activeHighlights.entries} />
        </div>
      </section>
    </div>
  );
}

function Playback({ frames, rawCount, playback, traceMode, setTraceMode }) {
  const { step, setStep, isPlaying, togglePlay, speed, setSpeed } = playback;
  const max = Math.max(frames.length - 1, 0);

  return (
    <div className="playback">
      <button className="icon-button" type="button" onClick={() => setStep(step - 1)} disabled={!frames.length || step === 0} title="Previous step">
        <StepBackIcon />
      </button>
      <button className="play-button" type="button" onClick={togglePlay} disabled={frames.length < 2} title={isPlaying ? "Pause" : "Play"}>
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </button>
      <button className="icon-button" type="button" onClick={() => setStep(step + 1)} disabled={!frames.length || step === max} title="Next step">
        <StepForwardIcon />
      </button>

      <div className="speed-group" aria-label="Playback speed">
        {[0.5, 1, 2].map((option) => (
          <button key={option} className={speed === option ? "selected" : ""} type="button" onClick={() => setSpeed(option)}>
            {option}x
          </button>
        ))}
      </div>

      <div className="mode-group" aria-label="Trace mode">
        {TRACE_MODE_OPTIONS.map((option) => (
          <button key={option.value} className={traceMode === option.value ? "selected" : ""} type="button" onClick={() => setTraceMode(option.value)}>
            {option.label}
          </button>
        ))}
      </div>

      <div className="step-count">
        Snapshot {frames.length ? step + 1 : 0} / {frames.length}
        {rawCount && rawCount !== frames.length ? <small>{rawCount} raw</small> : null}
      </div>

      <input
        className="timeline"
        type="range"
        min="0"
        max={max}
        value={step}
        disabled={!frames.length}
        onChange={(event) => setStep(Number(event.target.value))}
        aria-label="Trace step"
      />
    </div>
  );
}

function Inspector({ frame, frames, jump }) {
  const [watch, setWatch] = useState("");
  const names = useMemo(() => [...new Set(frames.flatMap(f => Object.keys(f.locals)))].sort(), [frames]);
  const history = useMemo(() => watch ? frames.filter(f =>
    Object.hasOwn(f.locals, watch) && (!f.previous || f.changed.includes(watch))) : [], [frames, watch]);
  const value = watch ? frame.locals[watch] : null;
  const before = history.findLast(f => f.rawIndex < frame.rawIndex);
  const after = history.find(f => f.rawIndex > frame.rawIndex);
  return (
    <div className="inspector">
      <div className="call-path">
        <span className="eyebrow">Stack</span>
        <code title={frame.stack.join(" → ")}>{frame.stack.length > 5 ? "… → " : ""}{frame.stack.slice(-5).join(" → ")}</code>
        <span className="depth">Depth {frame.stack.length}</span>
      </div>
      <div className="step-description">
        <b>Line {frame.displayLine}</b>
        <code>{frame.displayLineText.trim()}</code>
      </div>
      <div className="delta">
        {frame.event === "return" ? <span>Returns <strong>{valueLabel(frame.returnValue)}</strong></span> :
          frame.changed.length ? frame.changed.map(name => (
            <span key={name}>{name} = {frame.previous?.locals[name] && <>{valueLabel(frame.previous.locals[name])} → </>}
              <strong>{Object.hasOwn(frame.locals, name) ? valueLabel(frame.locals[name]) : "removed"}</strong>
            </span>
          )) : frame.previous ? "No local values changed." : "Function entry · inspect the arguments before stepping."}
      </div>
      <div className="watch">
        <select aria-label="Watch variable" value={watch} onChange={e => setWatch(e.target.value)}>
          <option value="">Watch variable…</option>
          {names.map(name => <option key={name}>{name}</option>)}
        </select>
        {watch ? <>
          <code>{value ? valueLabel(value) : "Out of scope"}</code>
          <button className="subtle" disabled={!before} onClick={() => jump(before.rawIndex)} aria-label="Previous change">←</button>
          <button className="subtle" disabled={!after} onClick={() => jump(after.rawIndex)}>Next change →</button>
        </> : <small>Click a line number to pause there during playback.</small>}
      </div>
    </div>
  );
}

function Log({ frames, selected, jump }) {
  const [filter, setFilter] = useState("");
  const matches = frames.filter(f =>
    [f.line, f.lineText, f.stack.at(-1), ...f.changed].join(" ").toLowerCase().includes(filter.trim().toLowerCase()));
  return <div className="events">
    <input placeholder="Filter by line, function or changed variable" value={filter} onChange={e => setFilter(e.target.value)} />
    {matches.length === 0 && <p>No matching events.</p>}
    {matches.map(frame => (
      <button type="button" className={`log-row ${frame.rawIndex === selected ? "selected" : ""}`}
        key={frame.rawIndex} onClick={() => jump(frame.rawIndex)}>
        <span className="log-index">{frame.rawIndex + 1}</span>
        <span className="log-message">{frame.stack.at(-1)} · {frame.lineText.trim()}</span>
        <code>{frame.event === "return" ? "→ " + valueLabel(frame.returnValue) : "L" + frame.line}</code>
      </button>
    ))}
  </div>;
}

function Cases({ draft, results, editCase, addCase, removeCase, selectCase, running, runIndex, settings }) {
  const { cases, active } = draft;
  const current = cases[active];
  return <section className="cases panel">
    <div className="case-header row">
      <span className="eyebrow">Test cases</span>
      <div>
        <button className="link" disabled={running || cases.length >= MAX_CASES} onClick={addCase}>+ Add case</button>
        <button className="subtle" disabled={running || cases.length === 1} onClick={removeCase} aria-label="Remove current case">Remove</button>
      </div>
    </div>
    <div className="case-tabs">
      {cases.map((item, i) => {
        const status = i === runIndex ? "Running" : verdict(results[i]);
        return <button type="button" key={i} onClick={() => selectCase(i)} className={status} aria-pressed={i === active}>
          Case {i + 1}{status && <b>{status}</b>}
        </button>;
      })}
    </div>
    <div className="test-fields">
      <label>Input
        <textarea aria-label="Testcase input" spellCheck={false} value={current.testcase}
          onChange={e => editCase({testcase:e.target.value})} placeholder="nums = [2, 7], target = 9" />
      </label>
      <label>Expected <small>{draft.compareArg ? "· " + draft.compareArg : "· optional"}</small>
        <textarea aria-label="Expected output" spellCheck={false} value={current.expectedOutput}
          onChange={e => editCase({expectedOutput:e.target.value})} placeholder="Any result" />
      </label>
    </div>
    {settings}
  </section>;
}

function Result({ trace, current, compareArg, runIndex, total, results }) {
  const status = verdict(trace);
  const graded = results.filter(t => t && (!t.ok || t.matches !== null));
  return (
    <div role="status" className={`outcome ${status}`}>
      {runIndex !== null ? <span>Running case {runIndex + 1} of {total}…</span> :
        trace ? <>
          <b>{status}{trace.errorLine ? " · line " + trace.errorLine : ""}</b>
          {trace.ok ? <>
            <span>{compareArg || "Output"} <code>{trace.outputText}</code></span>
            {trace.matches === false && <span>Expected <code>{current.expectedOutput}</code></span>}
          </> : <span>{trace.error}</span>}
        </> : <span>Run this case to step through your code.</span>}
      {graded.length > 0 && <strong>{graded.filter(r => r.matches).length}/{graded.length} passed</strong>}
    </div>
  );
}

const EMPTY_FRAMES = [];

function Workspace({ problem, shared, theme, toggleTheme, library, reviewed, toggleReviewed }) {
  const [draft, setDraft] = useState(() => shared?.draft ?? loadDraft(problem));
  const [sharing, setSharing] = useState(false);
  const pendingEvent = useRef(shared?.event || 0);
  const [saved, setSaved] = useState(true);
  const [results, setResults] = useState([]);
  const [runIndex, setRunIndex] = useState(null);
  const [tab, setTab] = useState("Guide");
  const [traceMode, setMode] = useState(Object.hasOwn(TRACE_MODES, shared?.mode) ? shared.mode : "updates");
  const [visualType, setVisualType] = useState(Object.hasOwn(VISUALIZATION_TYPES, shared?.view) ? shared.view : problem.visualType);
  const [visualRoles, setVisualRoles] = useState({});
  const [breaks, setBreaks] = useState([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const generation = useRef(0);
  const { mode, cases, active, compareArg, functionName, unordered } = draft;
  const code = draft[mode];
  const trace = results[active];
  const running = runIndex !== null;
  const rawFrames = trace?.frames || EMPTY_FRAMES;
  const frames = useMemo(() => annotateFrames(rawFrames), [rawFrames]);
  const visible = useMemo(() => filterFrames(frames, traceMode, breaks), [frames, traceMode, breaks]);
  const playback = useTracePlayback(visible, breaks);
  const frame = visible[playback.step];

  useEffect(() => {
    if (!shared) setSaved(save(problem.id, draft));
  }, [problem, draft, shared]);

  useEffect(() => {
    // Defer until mount settles so Strict Mode cannot start the worker twice.
    if (!shared || shared.snippet || !shared.event) return;
    const timer = setTimeout(() => run(), 0);
    return () => clearTimeout(timer);
  }, [shared]);
  useEffect(() => () => {
    generation.current++;
    cancelPendingRun();
  }, []);

  function patch(values) {
    setDraft(prev => ({ ...prev, ...values }));
  }
  function stop() {
    generation.current++;
    stopRunner();
    setRunIndex(null);
  }
  function resetTrace() {
    pendingEvent.current = 0;
    if (running) stop();
    setResults([]);
    playback.seekRaw(0);
  }
  function setCode(next) {
    resetTrace();
    if (code.split("\n").length !== next.split("\n").length) setBreaks([]);
    patch({ [mode]: next });
  }
  function switchMode() {
    resetTrace();
    setBreaks([]);
    patch({ mode: mode === "practice" ? "example" : "practice" });
  }
  function restore() {
    if (!window.confirm("Restore the current code and all test cases? Your notes and other editor mode will stay saved.")) return;
    resetTrace();
    setBreaks([]);
    patch({ [mode]: mode === "example" ? problem.code : problem.starter, active: 0,
      cases: problem.cases, compareArg: problem.compareArg || "", unordered: !!problem.unordered, functionName: "" });
  }
  function editCase(fields) {
    if (running) stop();
    playback.seekRaw(0);
    setResults(prev => prev.map((result, i) => i === active ? null : result));
    patch({ cases: cases.map((item, i) => i === active ? { ...item, ...fields } : item) });
  }
  function selectCase(index) {
    playback.seekRaw(0);
    patch({ active: index });
    if (results[index]) setTab("Trace");
  }
  function addCase() {
    if (cases.length >= MAX_CASES) return;
    playback.seekRaw(0);
    patch({ active: cases.length, cases: [...cases, {testcase: "", expectedOutput: ""}] });
  }
  function removeCase() {
    if (cases.length < 2) return;
    playback.seekRaw(0);
    const remaining = cases.filter((_, i) => i !== active);
    setResults(prev => prev.filter((_, i) => i !== active));
    patch({ cases: remaining, active: Math.min(active, remaining.length - 1) });
  }
  function toggleBreak(line) {
    playback.setIsPlaying(false);
    setBreaks(prev => prev.includes(line) ? prev.filter(n => n !== line) : [...prev, line]);
  }
  function jump(index) {
    setMode("raw");
    playback.seekRaw(index);
    setTab("Trace");
  }
  async function run(all = false) {
    if (running) return;
    if (shared?.snippet && !window.confirm("Only run shared Python you have reviewed and trust. Run it in this browser?")) return;
    const id = ++generation.current;
    const indices = all ? cases.map((_, i) => i) : [active];
    const next = cases.map((_, i) => indices.includes(i) ? null : results[i]);
    setResults([...next]);
    setTab("Trace");
    playback.seekRaw(0);
    for (const i of indices) {
      setRunIndex(i);
      let response;
      try {
        response = await runTraceInBrowser({ code, functionName, compareArg, unordered, ...cases[i] });
      } catch (error) {
        response = {ok: false, error: error.message};
      }
      if (generation.current !== id) return;
      next[i] = response;
      setResults([...next]);
    }
    setRunIndex(null);
    const failed = indices.find(i => !next[i].ok || next[i].matches === false);
    patch({ active: failed ?? active });
    const target = pendingEvent.current - 1;
    pendingEvent.current = 0;
    if (target >= 0 && next[active]?.frames?.[target] && (failed ?? active) === active) {
      const snapshots = annotateFrames(next[active].frames);
      if (!filterFrames(snapshots, traceMode, breaks).some(f => f.rawIndex === target)) setMode("raw");
      playback.seekRaw(target);
    } else {
      playback.seekRaw(0);
    }
  }

  useEffect(() => {
    function keyDown(event) {
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "Escape" && running) return stop();
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        if (!event.repeat) run(event.shiftKey);
        return;
      }
      if (editableTarget(event.target) || tab !== "Trace" || !frame) return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        playback.setStep(playback.step + (event.key === "ArrowRight" ? 1 : -1));
      }
    }
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  });

  return <main className="app-shell">
    <header className="topbar">
      <a href="./" className="brand"><span className="brand-mark">C</span><strong>LeetCode Visualizer</strong></a>
      <button className="problem-switch" title="Browse 20 problems or paste your own solution" onClick={library} aria-label="Open problem library">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 4h7v7H3zm11 0h7v7h-7zM3 15h7v6H3zm11 0h7v6h-7z"/></svg>
        <span>{problem.title}</span><b>⌄</b>
      </button>
      <div className="actions">
        <button className="secondary-button share-trigger" disabled={running}
          onClick={() => { playback.setIsPlaying(false); setSharing(true); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 14 15 10M10 8l2-2a4 4 0 0 1 6 6l-2 2m-2 2-2 2a4 4 0 0 1-6-6l2-2"/>
          </svg>Share
        </button>
        {running ? <button className="secondary-button stop" onClick={stop}>■ Stop run</button> :
          <><button className="secondary-button" onClick={() => run()} title="Ctrl / ⌘ + Enter"><RunIcon />Run case</button>
            <button className="primary-button" onClick={() => run(true)} title="Ctrl / ⌘ + Shift + Enter">Run all ({cases.length})</button></>}
      </div>
      <button className="secondary-button theme-toggle" onClick={toggleTheme} title="Switch theme">{theme === "dark" ? "Light" : "Dark"}</button>
      <a className="github-button" href="https://github.com/krishna-dhulipalla/leetcode-visualizer"
        target="_blank" rel="noreferrer" aria-label="Star this project on GitHub">
        <GitHubIcon /><span>Star</span>
      </a>
    </header>
    {sharing && <ShareDialog problem={problem} draft={draft} mode={traceMode} view={visualType}
      event={frame ? frame.rawIndex + 1 : 0} close={() => setSharing(false)} />}
    <div className="workspace">
      <div className="left-column">
        <CodeEditor code={code} setCode={setCode} currentLine={tab === "Trace" ? frame?.displayLine : null}
          errorLine={trace?.errorLine} breaks={breaks} toggleBreak={toggleBreak}>
          <div className="editor-tabs row">
            <div className="segmented">
              {problem.starter ? ["example", "practice"].map(key => (
                <button aria-pressed={key === mode} key={key} onClick={() => {if (key !== mode) switchMode();}}>
                  {key === "example" ? "Example" : "Practice"}
                </button>)) : <span>solution.py</span>}
            </div>
            <span className="muted">{shared ? "Temporary copy" : saved ? "Python · Saved locally" : "Storage unavailable"}</span>
            <button className="subtle restore" onClick={restore} title="Restore code and test cases"><ResetIcon />Restore</button>
          </div>
        </CodeEditor>
        <Cases draft={draft} results={results} editCase={editCase} addCase={addCase} removeCase={removeCase}
          selectCase={selectCase} running={running} runIndex={runIndex}
          settings={<div className="settings">
            <button className="link" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(!settingsOpen)}>
              {settingsOpen ? "▾" : "▸"} Run settings
            </button>
            {!settingsOpen && <small>{functionName || "Auto entry"} · {compareArg ? "Check " + compareArg : "Check return value"}{unordered && " · Any order"}</small>}
            {settingsOpen && <label className="order-switch"><input type="checkbox" checked={unordered}
              onChange={e => { resetTrace(); patch({unordered:e.target.checked}); }} /> Ignore outer list order</label>}
            {settingsOpen && <div className="test-fields">
              <label>Entry point<input value={functionName} placeholder="Auto" onChange={e => {resetTrace(); patch({functionName: e.target.value});}} /></label>
              <label>Check parameter<input placeholder="Return value" value={compareArg} onChange={e => {resetTrace(); patch({compareArg: e.target.value});}} /></label>
            </div>}
          </div>} />
      </div>
      <section className="panel right-column">
        <div className="workspace-tabs">
          {["Guide", "Trace", "Events", "Console"].map(name =>
            <button key={name} aria-pressed={tab === name} onClick={() => {playback.setIsPlaying(false); setTab(name);}}>
              {name}{name === "Console" && trace?.stdout ? " •" : ""}
            </button>)}
          <span>{frames.length ? frames.length + " events" : ""}</span>
          {!running && results.some(Boolean) && <button className="subtle clear" onClick={resetTrace}>Clear traces</button>}
        </div>
        {shared && <div className="shared-banner">
          <span>{shared.snippet ? "Shared code · Review before running." : "Shared example"} Changes here are temporary.</span>
          <a href={problem.id === "custom" ? "./#scratchpad" : problemPath(problem)}>Open my draft</a>
        </div>}
        <Result trace={trace} current={cases[active]} compareArg={compareArg} runIndex={runIndex} total={cases.length} results={results} />
        {tab === "Guide" ? <Guide problem={problem} shared={shared} notes={draft.notes} setNotes={notes => patch({notes})}
          reviewed={reviewed} toggleReviewed={toggleReviewed} mode={mode} switchMode={switchMode} /> :
          tab === "Console" ? <pre className="console">{trace?.stdout || "Use print() to inspect values here."}</pre> :
          tab === "Events" ? <Log frames={frames} selected={frame?.rawIndex} jump={jump} /> :
          !frame ? <div className="empty-run">
            {running ? "Preparing the Python trace…" : trace?.error ? "Fix the error above and run the case again." : "Run a case to see each step."}
          </div> : <>
            <Playback frames={visible} rawCount={frames.length} playback={playback} traceMode={traceMode}
              setTraceMode={mode => {playback.seekRaw(frame.rawIndex); setMode(mode);}} />
            <div className="trace-body">
              <Inspector key={active} frame={frame} frames={frames} jump={jump} />
              <Visualization frame={frame} previousFrame={frame.previous} controlFlow={trace.controlFlow}
                traceArgs={trace.args} visualType={visualType} setVisualType={setVisualType} visualRoles={visualRoles}
                setVisualRoles={setVisualRoles} />
            </div>
          </>}
      </section>
    </div>
  </main>;
}

const catalog = [custom, ...problems];

export default function App({ pageId }) {
  const [hash, setHash] = useState(() => location.hash);
  const current = useMemo(() => {
    const scratch = !pageId && (hash === "#scratchpad" || hash.startsWith("#snippet="));
    if (scratch) return custom;
    const id = pageId || read("current", "two-sum-ii");
    return catalog.find(p => p.id === id) ?? problems[1];
  }, [pageId, hash]);
  const shared = useMemo(() => parseShare(current, hash), [current, hash]);
  useEffect(() => {
    const update = () => setHash(location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    if (!shared) save("current", current.id);
  }, [current, shared]);
  const [library, setLibrary] = useState(false);
  const [completed, setCompleted] = useState(() => {
    const ids = read("reviewed", []);
    return problems.filter(p => Array.isArray(ids) && ids.includes(p.id)).map(p => p.id);
  });
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem("leetcode-visualizer-theme") === "light" ? "light" : "dark"; }
    catch { return "dark"; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("leetcode-visualizer-theme", theme); } catch { /* session only */ }
  }, [theme]);
  const reviewed = completed.includes(current.id);
  return <>
    <Workspace key={current.id + hash} problem={current} shared={shared} theme={theme} toggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
      library={() => setLibrary(true)} reviewed={reviewed} toggleReviewed={() => {
        const next = reviewed ? completed.filter(id => id !== current.id) : [...completed, current.id];
        setCompleted(next);
        save("reviewed", next);
      }} />
    {library && <Library current={current.id} completed={completed} close={() => setLibrary(false)} />}
  </>;
}
