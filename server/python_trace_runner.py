import ast
import bisect
import builtins
import collections
import contextlib
import copy
import functools
import heapq
import inspect
import io
import tokenize
import types
import itertools
import json
import math
import operator
import string
import sys
import traceback
from typing import Any, Dict, List, Optional, Set, Tuple


USER_FILENAME = "<user_solution>"
MAX_STEPS = 800


class TraceOutput(io.StringIO):
    def write(self, text):
        if self.tell() + len(text) > 100_000:
            raise RuntimeError("Console exceeded 100,000 characters. Reduce print output.")
        return super().write(text)


class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right


class JsonLiterals(ast.NodeTransformer):
    values = {"true": True, "false": False, "null": None}

    def visit_Name(self, node):
        if node.id in self.values:
            return ast.Constant(value=self.values[node.id])
        return node


def parse_value(raw: str) -> Any:
    """Parse Python and JSON literals without rewriting text inside quotes."""
    raw = raw.strip()
    try:
        tree = ast.parse(raw, mode="eval")
        return ast.literal_eval(JsonLiterals().visit(tree))
    except (SyntaxError, ValueError):
        if raw.isidentifier():
            return raw
        raise ValueError(f"Invalid value {raw[:80]!r}. Use a literal and quote text.") from None


def parse_testcase(raw: str) -> tuple[dict[str, Any], list[Any]]:
    named, ordered = {}, []
    raw = raw.strip().removeprefix("Input:").strip()
    # Only split on commas and newlines outside strings and nested containers.
    tokens = []
    depth = 0

    def flush():
        field = tokenize.untokenize(tokens).strip()
        tokens.clear()
        if not field:
            return
        key, equal, value = field.partition("=")
        key = key.strip()
        if equal and key.isidentifier():
            if key in named:
                raise ValueError(f"Duplicate testcase parameter '{key}'.")
            named[key] = parse_value(value)
        else:
            ordered.append(parse_value(field))

    try:
        for token in tokenize.generate_tokens(io.StringIO(raw).readline):
            if token.type in (tokenize.INDENT, tokenize.DEDENT, tokenize.COMMENT, tokenize.ENDMARKER):
                continue
            if token.type == tokenize.NEWLINE or (token.string == "," and depth == 0):
                flush()
            elif token.type != tokenize.NL:
                depth += int(token.string in ("(", "[", "{")) - int(token.string in (")", "]", "}"))
                tokens.append((token.type, token.string))
        flush()
    except (tokenize.TokenError, IndentationError) as exc:
        raise ValueError("Check the brackets and quotes in the testcase.") from exc
    return named, ordered


def build_linked_list(values: Any, pos: Optional[int] = None) -> Optional[ListNode]:
    if values in (None, []):
        return None

    nodes = [ListNode(value) for value in values]
    for index, node in enumerate(nodes):
        node._source_index = index
    for index in range(len(nodes) - 1):
        nodes[index].next = nodes[index + 1]

    if pos is not None and 0 <= pos < len(nodes):
        nodes[-1].next = nodes[pos]

    return nodes[0] if nodes else None


def build_tree(values: Any) -> Optional[TreeNode]:
    if values in (None, []):
        return None

    nodes = [None if value is None else TreeNode(value) for value in values]
    kids = collections.deque(nodes[1:])

    for index, node in enumerate(nodes):
        if node is None:
            continue
        node._source_index = index
        if kids:
            node.left = kids.popleft()
        if kids:
            node.right = kids.popleft()

    return nodes[0]


def annotation_name(annotation: Any) -> str:
    if annotation is inspect._empty:
        return ""
    return str(annotation).replace("typing.", "")


def convert_arg(param_name: str, value: Any, annotation: Any, named: dict[str, Any]) -> Any:
    hint = annotation_name(annotation)
    if ("ListNode" in hint or (not hint and param_name in {"head", "list"})) and isinstance(value, list):
        return build_linked_list(value, named.get("pos"))
    if ("TreeNode" in hint or (not hint and param_name in {"root", "tree"})) and isinstance(value, list):
        return build_tree(value)
    if isinstance(value, tuple) and ("List[" in hint or "list[" in hint or hint in {"list", "<class 'list'>"}):
        return list(value)
    return value


def source_segment(code: str, node: ast.AST, fallback: str = "") -> str:
    segment = ast.get_source_segment(code, node)
    return segment.strip() if segment else fallback


def target_names(node: ast.AST) -> list[str]:
    if isinstance(node, ast.Name):
        return [node.id]
    if isinstance(node, (ast.Tuple, ast.List)):
        names: list[str] = []
        for item in node.elts:
            names.extend(target_names(item))
        return names
    return []


def loop_iterator_metadata(node: ast.For, code: str) -> dict[str, Any]:
    names = target_names(node.target)
    metadata: dict[str, Any] = {
        "targetNames": names,
        "iteratorText": source_segment(code, node.iter),
    }

    iterator = node.iter
    if isinstance(iterator, ast.Name):
        metadata.update({"iteratorKind": "direct", "collectionName": iterator.id})
    elif (
        isinstance(iterator, ast.Call)
        and isinstance(iterator.func, ast.Name)
        and iterator.func.id == "enumerate"
        and iterator.args
        and isinstance(iterator.args[0], ast.Name)
    ):
        metadata.update(
            {
                "iteratorKind": "enumerate",
                "collectionName": iterator.args[0].id,
                "indexName": names[0] if names else "",
                "itemName": names[1] if len(names) > 1 else "",
            }
        )
    elif (
        isinstance(iterator, ast.Call)
        and isinstance(iterator.func, ast.Name)
        and iterator.func.id == "range"
        and len(iterator.args) == 1
        and isinstance(iterator.args[0], ast.Call)
        and isinstance(iterator.args[0].func, ast.Name)
        and iterator.args[0].func.id == "len"
        and iterator.args[0].args
        and isinstance(iterator.args[0].args[0], ast.Name)
    ):
        metadata.update(
            {
                "iteratorKind": "rangeLen",
                "collectionName": iterator.args[0].args[0].id,
                "indexName": names[0] if names else "",
            }
        )

    return metadata


def build_control_flow_metadata(code: str) -> list[dict[str, Any]]:
    tree = ast.parse(code, filename=USER_FILENAME)
    loops: list[dict[str, Any]] = []

    for node in ast.walk(tree):
        if not isinstance(node, (ast.For, ast.While)):
            continue

        line = getattr(node, "lineno", None)
        end_line = getattr(node, "end_lineno", line)
        if line is None or end_line is None:
            continue

        if isinstance(node, ast.For):
            record = {
                "type": "for",
                "line": line,
                "endLine": end_line,
                "column": getattr(node, "col_offset", 0),
                "text": source_segment(code, node, "").splitlines()[0].strip(),
            }
            record.update(loop_iterator_metadata(node, code))
        else:
            record = {
                "type": "while",
                "line": line,
                "endLine": end_line,
                "column": getattr(node, "col_offset", 0),
                "text": source_segment(code, node, "").splitlines()[0].strip(),
                "conditionText": source_segment(code, node.test),
            }

        loops.append(record)

    return sorted(loops, key=lambda item: (item["line"], item["column"]))


def non_finite_label(value: float) -> Optional[str]:
    if math.isinf(value):
        return "inf" if value > 0 else "-inf"
    if math.isnan(value):
        return "nan"
    return None


def display_value(value: Any, depth: int = 0, seen: Optional[set[int]] = None) -> str:
    if seen is None:
        seen = set()
    if depth > 2:
        return "..."
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, float):
        special_label = non_finite_label(value)
        if special_label:
            return special_label
    if isinstance(value, (int, float, str)):
        return json.dumps(value) if isinstance(value, str) else str(value)
    if isinstance(value, ListNode):
        serialized = serialize_linked_list(value)
        parts = [display_value(item) for item in serialized["value"]]
        tail = f" -> cycle[{serialized['cycleTo']}]" if serialized.get("cycleTo") is not None else ""
        return " -> ".join(parts) + tail
    if isinstance(value, TreeNode):
        return json.dumps(serialize_tree(value)["value"])
    if isinstance(value, (list, tuple)):
        return "[" + ", ".join(display_value(item, depth + 1, seen) for item in value[:8]) + (", ..." if len(value) > 8 else "") + "]"
    if isinstance(value, dict):
        object_id = id(value)
        if object_id in seen:
            return "{...}"
        seen.add(object_id)
        entries = list(value.items())[:8]
        body = ", ".join(f"{display_value(key, depth + 1, seen)}: {display_value(val, depth + 1, seen)}" for key, val in entries)
        return "{" + body + (", ..." if len(value) > 8 else "") + "}"
    if isinstance(value, set):
        return "{" + ", ".join(display_value(item, depth + 1, seen) for item in list(value)[:8]) + ("..." if len(value) > 8 else "") + "}"
    if isinstance(value, (types.GeneratorType, range, enumerate, zip, map, filter)) or hasattr(value, "__next__"):
        return value.__class__.__name__
    return repr(value)


def serialize_linked_list(head: Optional[ListNode]) -> dict[str, Any]:
    values, indices = [], []
    seen: dict[int, int] = {}
    node = head
    cycle_to = None

    while node is not None and len(values) < 80:
        object_id = id(node)
        if object_id in seen:
            cycle_to = seen[object_id]
            break
        seen[object_id] = len(values)
        values.append(serialize_value(node.val))
        indices.append(getattr(node, "_source_index", None))
        node = node.next

    return {"type": "linked-list", "value": values, "cycleTo": cycle_to, "indices": indices}


def serialize_tree(root: Optional[TreeNode]) -> dict[str, Any]:
    if root is None:
        return {"type": "tree", "value": [], "nodes": []}

    output: list[Any] = []
    queue = collections.deque([root])
    while queue and len(output) < 120:
        node = queue.popleft()
        if node is None:
            output.append(None)
            continue
        output.append(node.val)
        queue.append(node.left)
        queue.append(node.right)

    while output and output[-1] is None:
        output.pop()

    nodes: list[dict[str, Any]] = []
    node_ids: dict[int, int] = {}
    node_queue = collections.deque()

    def node_id(node: TreeNode) -> int:
        object_id = id(node)
        if object_id not in node_ids:
            node_ids[object_id] = len(nodes)
            nodes.append({
                "id": node_ids[object_id], "sourceIndex": getattr(node, "_source_index", None),
                "value": serialize_value(node.val), "left": None, "right": None,
            })
            node_queue.append(node)
        return node_ids[object_id]

    node_id(root)
    while node_queue and len(nodes) < 120:
        node = node_queue.popleft()
        current_id = node_ids[id(node)]
        if node.left is not None:
            nodes[current_id]["left"] = node_id(node.left)
        if node.right is not None:
            nodes[current_id]["right"] = node_id(node.right)

    return {
        "type": "tree",
        "value": [serialize_value(item) if item is not None else {"type": "none", "value": None, "label": "null"} for item in output],
        "nodes": nodes,
    }


def serialize_value(value: Any, depth: int = 0, seen: Optional[set[int]] = None) -> dict[str, Any]:
    if seen is None:
        seen = set()
    if depth > 5:
        return {"type": "object", "value": "...", "label": "..."}

    if value is None:
        return {"type": "none", "value": None, "label": "null"}
    if isinstance(value, bool):
        return {"type": "scalar", "value": value, "label": "true" if value else "false"}
    if isinstance(value, float):
        special_label = non_finite_label(value)
        if special_label:
            return {"type": "scalar", "value": None, "label": special_label}
    if isinstance(value, (int, float, str)):
        return {"type": "scalar", "value": value, "label": display_value(value)}
    if isinstance(value, ListNode):
        return serialize_linked_list(value)
    if isinstance(value, TreeNode):
        return serialize_tree(value)
    if isinstance(value, tuple):
        return {"type": "tuple", "value": [serialize_value(item, depth + 1, seen) for item in value], "label": display_value(value)}
    if isinstance(value, (list, collections.deque)):
        value = list(value) if isinstance(value, collections.deque) else value
        return {"type": "array", "value": [serialize_value(item, depth + 1, seen) for item in value], "label": display_value(value)}
    if isinstance(value, dict):
        object_id = id(value)
        if object_id in seen:
            return {"type": "object", "value": "{...}", "label": "{...}"}
        seen.add(object_id)
        entries = [
            {"key": serialize_value(key, depth + 1, seen), "value": serialize_value(val, depth + 1, seen)}
            for key, val in value.items()
        ]
        return {"type": "map", "value": entries, "label": display_value(value)}
    if isinstance(value, set):
        return {"type": "set", "value": [serialize_value(item, depth + 1, seen) for item in value], "label": display_value(value)}
    if isinstance(value, (types.GeneratorType, range, enumerate, zip, map, filter)) or hasattr(value, "__next__"):
        return {"type": "iterator", "value": value.__class__.__name__, "label": value.__class__.__name__}

    if hasattr(value, "__dict__"):
        attrs = {
            key: serialize_value(val, depth + 1, seen)
            for key, val in vars(value).items()
            if not key.startswith("_")
        }
        return {"type": "object", "value": attrs, "label": value.__class__.__name__}

    return {"type": "object", "value": repr(value), "label": repr(value)}


def safe_locals(frame_locals: dict[str, Any]) -> dict[str, dict[str, Any]]:
    hidden = {"self", "__class__"}
    return {
        key: serialize_value(value)
        for key, value in frame_locals.items()
        if key not in hidden and not key.startswith("__") and not key.startswith(".") and not callable(value)
    }


def find_callable(namespace: dict[str, Any], function_name: Optional[str] = None):
    """Consider only definitions in the submitted code, in source order."""
    candidates = {}
    solution = namespace.get("Solution")
    if inspect.isclass(solution):
        for name, member in vars(solution).items():
            if not name.startswith("_") and (inspect.isfunction(inspect.unwrap(member)) or isinstance(member, (staticmethod, classmethod))):
                candidates[f"Solution.{name}"] = name
    for name, obj in namespace.items():
        if callable(obj) and inspect.isfunction(inspect.unwrap(obj)) and getattr(obj, "__module__", None) == "__solution__" and not name.startswith("_"):
            candidates[name] = None

    key = function_name or next(iter(candidates), None)
    if key and key not in candidates and f"Solution.{key}" in candidates:
        key = f"Solution.{key}"
    if key not in candidates:
        choices = ", ".join(candidates) or "define a Solution method or a top-level function"
        raise ValueError(f"Cannot find '{key or 'an entry point'}'. Available choices: {choices}.")
    method = candidates[key]
    return (getattr(solution(), method) if method else namespace[key]), key


ALLOWED_IMPORTS = {
    "array",
    "bisect",
    "collections",
    "copy",
    "functools",
    "heapq",
    "itertools",
    "math",
    "operator",
    "string",
    "typing",
}


def safe_import(name, globals=None, locals=None, fromlist=(), level=0):
    root_name = name.split(".", 1)[0]
    if level != 0 or root_name not in ALLOWED_IMPORTS:
        raise ImportError(f"Import '{name}' is not allowed in the visualizer runner.")
    return builtins.__import__(name, globals, locals, fromlist, level)


SAFE_BUILTINS = {
    "classmethod": classmethod,
    "staticmethod": staticmethod,
    "property": property,
    "super": super,
    "type": type,
    "frozenset": frozenset,
    "__build_class__": builtins.__build_class__,
    "__import__": safe_import,
    "ArithmeticError": ArithmeticError,
    "AssertionError": AssertionError,
    "AttributeError": AttributeError,
    "BaseException": BaseException,
    "Exception": Exception,
    "False": False,
    "IndexError": IndexError,
    "KeyError": KeyError,
    "LookupError": LookupError,
    "NameError": NameError,
    "None": None,
    "NotImplementedError": NotImplementedError,
    "RuntimeError": RuntimeError,
    "StopIteration": StopIteration,
    "True": True,
    "TypeError": TypeError,
    "ValueError": ValueError,
    "ZeroDivisionError": ZeroDivisionError,
    "abs": abs,
    "all": all,
    "any": any,
    "bool": bool,
    "chr": chr,
    "dict": dict,
    "divmod": divmod,
    "enumerate": enumerate,
    "filter": filter,
    "float": float,
    "hash": hash,
    "int": int,
    "isinstance": isinstance,
    "issubclass": issubclass,
    "iter": iter,
    "len": len,
    "list": list,
    "map": map,
    "max": max,
    "min": min,
    "next": next,
    "object": object,
    "ord": ord,
    "pow": pow,
    "print": print,
    "range": range,
    "repr": repr,
    "reversed": reversed,
    "round": round,
    "set": set,
    "slice": slice,
    "sorted": sorted,
    "str": str,
    "sum": sum,
    "tuple": tuple,
    "zip": zip,
}


def make_namespace() -> dict[str, Any]:
    return {
        "__builtins__": SAFE_BUILTINS.copy(),
        "cache": functools.cache,
        "lru_cache": functools.lru_cache,
        "heappush": heapq.heappush,
        "heappop": heapq.heappop,
        "heapify": heapq.heapify,
        "__name__": "__solution__",
        "Any": Any,
        "Dict": Dict,
        "List": List,
        "Optional": Optional,
        "Set": Set,
        "Tuple": Tuple,
        "ListNode": ListNode,
        "TreeNode": TreeNode,
        "bisect": bisect,
        "collections": collections,
        "copy": copy,
        "defaultdict": collections.defaultdict,
        "Counter": collections.Counter,
        "deque": collections.deque,
        "functools": functools,
        "heapq": heapq,
        "itertools": itertools,
        "math": math,
        "operator": operator,
        "string": string,
        "inf": math.inf,
    }


def build_args(target, named: dict[str, Any], ordered: list[Any], namespace):
    params = inspect.signature(target).parameters
    named = named.copy()
    raw = collections.deque(ordered)
    for key, helper in (("pick", "guess"), ("bad", "isBadVersion")):
        if key in named and key not in params:
            hidden = named.pop(key)
            if not isinstance(hidden, int):
                raise ValueError(f"'{key}' must be an integer.")
            if key == "pick":
                namespace[helper] = lambda n, pick=hidden: (pick > n) - (pick < n)
            else:
                namespace[helper] = lambda n, bad=hidden: n >= bad

    pos = None
    if "head" in params and "pos" not in params:
        pos = named.pop("pos", None)
        if len(params) == 1 and len(raw) == (1 if "head" in named else 2) and pos is None:
            pos = raw.pop()
        if pos is not None and not isinstance(pos, int):
            raise ValueError("Cycle position must be an integer.")
    args, kwargs, values = [], {}, {}
    for param in params.values():
        if param.kind == inspect.Parameter.VAR_POSITIONAL:
            args.extend(raw)
            values[param.name] = list(raw)
            raw.clear()
            continue
        if param.kind == inspect.Parameter.VAR_KEYWORD:
            kwargs.update(named)
            values[param.name] = named
            named = {}
            continue
        if param.name in named:
            value = named.pop(param.name)
        elif raw and param.kind != inspect.Parameter.KEYWORD_ONLY:
            value = raw.popleft()
        elif param.default is not inspect._empty:
            value = param.default
        else:
            raise ValueError(f"Missing testcase value for parameter '{param.name}'.")
        value = convert_arg(param.name, value, param.annotation, {"pos": pos})
        values[param.name] = value
        if param.kind == inspect.Parameter.KEYWORD_ONLY:
            kwargs[param.name] = value
        else:
            args.append(value)
    if named or raw:
        raise ValueError("Unexpected testcase values. Check the method name and parameters.")
    return args, kwargs, values


def design_invocation(namespace, named, ordered):
    """LeetCode design format starts with a constructor followed by method calls."""
    if named.keys() == {"operations", "arguments"} and not ordered:
        ordered = [named["operations"], named["arguments"]]
    elif named:
        return None
    if len(ordered) != 2 or not isinstance(ordered[0], list) or not ordered[0]:
        return None
    operations, arguments = ordered
    cls = namespace.get(operations[0]) if isinstance(operations[0], str) else None
    if not inspect.isclass(cls) or cls.__module__ != "__solution__":
        return None
    if not isinstance(arguments, list) or len(operations) != len(arguments) or not all(isinstance(a, list) for a in arguments):
        raise ValueError("Provide one argument list per operation, including the constructor.")

    def invoke():
        obj = cls(*arguments[0])
        results = [None]
        for name, args in zip(operations[1:], arguments[1:]):
            if not isinstance(name, str) or name.startswith("_") or not callable(getattr(obj, name, None)):
                raise ValueError(f"Unknown operation '{name}' for {cls.__name__}.")
            results.append(copy.deepcopy(getattr(obj, name)(*args)))
        return results

    return invoke, cls.__name__, {"operations": operations, "arguments": arguments}


def output_value(value):
    """Full output for grading, independent of abbreviated snapshot labels."""
    if isinstance(value, (ListNode, TreeNode)):
        pending = collections.deque([value])
        seen, items = set(), []
        while pending:
            node = pending.popleft()
            if node is None:
                items.append(None)
                continue
            if id(node) in seen:
                raise ValueError("The output contains a cycle. Return a finite list or tree.")
            seen.add(id(node))
            items.append(node.val)
            if isinstance(node, TreeNode):
                pending.extend([node.left, node.right])
            elif node.next is not None:
                pending.append(node.next)
        if isinstance(value, TreeNode):
            while items and items[-1] is None:
                items.pop()
        return items
    if isinstance(value, (list, tuple, collections.deque)):
        return [output_value(item) for item in value]
    if isinstance(value, dict):
        return {str(key): output_value(item) for key, item in value.items()}
    if isinstance(value, (set, frozenset)):
        return [output_value(item) for item in sorted(value, key=repr)]
    if isinstance(value, float) and not math.isfinite(value):
        return non_finite_label(value)
    if value is None or isinstance(value, (str, bool, int, float)):
        return value
    return display_value(value)


def outputs_match(actual, expected, unordered=False):
    if unordered and isinstance(actual, list) and isinstance(expected, list):
        # Only the outer list is unordered. Preserve duplicates and inner order.
        def key(value):
            return json.dumps(value, sort_keys=True)
        return collections.Counter(map(key, actual)) == collections.Counter(map(key, expected))
    if isinstance(actual, bool) or isinstance(expected, bool):
        return actual is expected
    if isinstance(actual, list) and isinstance(expected, list):
        return len(actual) == len(expected) and all(outputs_match(x, y) for x, y in zip(actual, expected))
    if isinstance(actual, dict) and isinstance(expected, dict):
        return actual.keys() == expected.keys() and all(outputs_match(actual[k], expected[k]) for k in actual)
    return actual == expected


def run_trace(payload: dict[str, Any], frames=None, stdout_buffer=None) -> dict[str, Any]:
    code = payload.get("code", "")
    source_lines = code.splitlines()
    control_flow = build_control_flow_metadata(code)
    stdout_buffer = stdout_buffer or TraceOutput()
    frames = frames if frames is not None else []
    namespace = make_namespace()
    compiled = compile(code, USER_FILENAME, "exec")
    function_name = (payload.get("functionName") or "").strip()
    named, ordered = parse_testcase(payload.get("testcase", ""))
    with contextlib.redirect_stdout(stdout_buffer):
        exec(compiled, namespace)
        design = None if function_name else design_invocation(namespace, named, ordered)
        if design:
            invoke, call_name, values = design
        else:
            target, call_name = find_callable(namespace, function_name)
            args, kwargs, values = build_args(target, named, ordered, namespace)
            invoke = functools.partial(target, *args, **kwargs)

    compare_arg = (payload.get("compareArg") or "").strip()
    if compare_arg and compare_arg not in values:
        raise ValueError(f"Unknown output parameter '{compare_arg}'. Choose one of {', '.join(values)}.")
    original_args = {name: serialize_value(value) for name, value in values.items()}
    calls, stack = {}, []
    step_count = 0
    next_id = 0
    trace_bytes = 0

    def tracer(frame, event, arg):
        nonlocal step_count, next_id, trace_bytes
        name = frame.f_code.co_name
        if frame.f_code.co_filename != USER_FILENAME or name.startswith("<"):
            return None
        if event == "call":
            next_id += 1
            calls[frame] = next_id
            stack.append(name)
        elif event in ("line", "return"):
            if event == "line":
                step_count += 1
                if step_count > MAX_STEPS:
                    raise RuntimeError(f"Trace exceeded {MAX_STEPS} steps. Try a smaller testcase.")
            line = frame.f_lineno
            local = safe_locals(frame.f_locals)
            if design and "self" in frame.f_locals:
                fields = getattr(frame.f_locals["self"], "__dict__", {})
                local.update({f"self.{key}": serialize_value(val) for key, val in fields.items()})
            snapshot = {
                "event": event,
                "line": line,
                "lineText": source_lines[line - 1] if 0 < line <= len(source_lines) else "",
                "locals": local,
                "callId": calls[frame],
                "stack": stack.copy(),
            }
            if event == "return":
                stack.pop()
                del calls[frame]
                snapshot["returnValue"] = serialize_value(arg)
            trace_bytes += len(json.dumps(snapshot))
            if trace_bytes > 4_000_000:
                raise RuntimeError("Trace data exceeded 4 MB. Try a smaller testcase.")
            frames.append(snapshot)
        return tracer

    previous = sys.gettrace()
    try:
        with contextlib.redirect_stdout(stdout_buffer):
            sys.settrace(tracer)
            result = invoke()
    finally:
        sys.settrace(previous)
        calls.clear()

    actual = output_value(values[compare_arg] if compare_arg else result)
    expected = (payload.get("expectedOutput") or "").strip()
    matches = None
    if expected:
        try:
            expected_value = output_value(parse_value(expected))
        except ValueError:
            if not isinstance(actual, str):
                raise
            expected_value = expected
        matches = outputs_match(actual, expected_value, payload.get("unordered", False))
    return {
        "ok": True,
        "callName": call_name,
        "params": list(values),
        "args": original_args,
        "frames": frames,
        "result": serialize_value(result),
        "outputText": json.dumps(actual, ensure_ascii=False),
        "matches": matches,
        "sourceLines": source_lines,
        "controlFlow": control_flow,
        "stdout": stdout_buffer.getvalue(),
        "warnings": [],
    }


def extract_error_location(exc: Exception) -> tuple[Optional[int], str]:
    if isinstance(exc, SyntaxError) and exc.filename == USER_FILENAME:
        return exc.lineno, (exc.text or "").strip()
    for frame in reversed(traceback.extract_tb(exc.__traceback__)):
        if frame.filename == USER_FILENAME:
            return frame.lineno, frame.line or ""
    return None, ""


def trace_response(payload):
    frames, stdout = [], TraceOutput()
    try:
        return run_trace(payload, frames, stdout)
    except Exception as exc:
        line, _ = extract_error_location(exc)
        # Python emits a synthetic return on exception propagation.
        while frames and frames[-1]["event"] == "return" and line is not None:
            frames.pop()
        return {
            "ok": False, "error": f"{type(exc).__name__}: {exc}", "errorLine": line,
            "frames": frames, "stdout": stdout.getvalue(),
        }


if __name__ == "__main__" and not globals().get("__PYODIDE_RUNNER__"):
    print(json.dumps(trace_response(json.loads(sys.stdin.read() or "{}")), allow_nan=False))
