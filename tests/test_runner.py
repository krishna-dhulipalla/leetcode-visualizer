import unittest
from server.python_trace_runner import run_trace, trace_response


class RunnerTest(unittest.TestCase):
    def run_case(self, code, testcase="", **options):
        return run_trace(dict(code=code, testcase=testcase, **options))

    def test_function_and_import(self):
        trace = self.run_case("from math import ceil\ndef square(n): return n * n", "3")
        self.assertEqual((trace["callName"], trace["result"]["value"]), ("square", 9))

    def test_source_order_and_explicit_target(self):
        code = "class Solution:\n def solve(self, x): return 3*x\n def add(self, x): return 2*x"
        self.assertEqual(self.run_case(code, "2")["result"]["value"], 6)
        self.assertEqual(self.run_case(code, "2", functionName="add")["result"]["value"], 4)
        with self.assertRaisesRegex(ValueError, "missing"):
            self.run_case(code, "2", functionName="missing")

    def test_literal_strings(self):
        code = "def f(s): return s"
        for text in ('"false, true, null"', '"nullify=true"', '["true", false, null]'):
            self.assertTrue(self.run_case(code, text, expectedOutput=text)["matches"])
        self.assertEqual(self.run_case(code, '"true"')["result"]["value"], "true")

    def test_multiline_inline_and_mixed(self):
        for raw in ("Input: nums = [1,\n 2], target = 7", "nums = [1,2]\n7", "[1,2], 7",
                    "target=7, nums=[1,2]", "[1, 2]\n# note\ntarget=7"):
            trace = self.run_case("def f(nums, target): return nums[0]+target", raw)
            self.assertEqual(trace["result"]["value"], 8)

    def test_bad_arguments(self):
        for raw in ("x=3, x=3", "x=[3", "unknown=4", "3, 4", "x=1+2"):
            with self.assertRaises(ValueError, msg=raw):
                self.run_case("def f(x): return x", raw)

    def test_args_and_comparison(self):
        code = "def f(a, b=1, *, c=3):\n a.append(b+c)"
        trace = self.run_case(code, "a=[0], c=5", expectedOutput="[0,6]", compareArg="a")
        self.assertEqual(trace["args"]["a"]["label"], "[0]")
        self.assertTrue(trace["matches"])
        self.assertEqual(trace["result"]["type"], "none")
        self.assertFalse(self.run_case("def f(): return False", expectedOutput="0")["matches"])
        self.assertTrue(self.run_case("def f(): return list(range(12))", expectedOutput=str(list(range(12))))["matches"])
        self.assertIsNone(self.run_case("def f(): return 1")["matches"])

    def test_call_frames_and_output(self):
        code = "def f(n):\n print(n)\n if n: return f(n-1)\n return 9"
        trace = self.run_case(code, "2")
        self.assertEqual(trace["stdout"], "2\n1\n0\n")
        self.assertEqual(max(len(f["stack"]) for f in trace["frames"]), 3)
        self.assertEqual(len({f["callId"] for f in trace["frames"]}), 3)

    def test_design_ops(self):
        code = "class Store:\n def __init__(self, n): self.n=n\n def add(self, x): self.n+=x\n def get(self): return self.n"
        trace = self.run_case(code, '["Store","get","add","get"]\n[[1],[],[5],[]]', expectedOutput="[null,1,null,6]")
        self.assertTrue(trace["matches"])
        self.assertEqual(trace["frames"][-1]["locals"]["self.n"]["value"], 6)
        with self.assertRaises(ValueError):
            self.run_case(code, '["Store","get"]\n[[1]]')

    def test_tree_linked_list_and_interactive(self):
        self.assertTrue(self.run_case("def f(root): return root", "[1,null,3]", expectedOutput="[1,null,3]")["matches"])
        self.assertTrue(self.run_case("def f(head): return head", "[1,2]", expectedOutput="[1,2]")["matches"])
        cycle = self.run_case("def f(head): return head.next.next is head", "[1,2]\n0")
        self.assertTrue(cycle["result"]["value"])
        self.assertEqual(self.run_case("def f(n): return guess(n)", "n=5, pick=4")["result"]["value"], -1)
        self.assertTrue(self.run_case("def f(n): return isBadVersion(n)", "n=5, bad=4")["result"]["value"])

    def test_error_keeps_previous_steps_and_output(self):
        out = trace_response({"code": "def f():\n print('here')\n return 1/0"})
        self.assertFalse(out["ok"])
        self.assertEqual(out["errorLine"], 3)
        self.assertEqual(out["stdout"], "here\n")
        self.assertEqual(out["frames"][-1]["line"], 3)
        self.assertEqual(trace_response({"code": "def f("})["errorLine"], 1)
        self.assertIn("800", trace_response({"code": "def f():\n while True:\n  pass"})["error"])

    def test_named_helper_and_memoization(self):
        code = "from functools import cache\n@cache\ndef fib(n): return n if n < 2 else fib(n-1)+fib(n-2)"
        self.assertTrue(self.run_case(code, "6", expectedOutput="8")["matches"])

    def test_explicit_array_annotation_overrides_head_heuristic(self):
        self.assertTrue(self.run_case("def f(head: List[int]): return head[0]", "[2]", expectedOutput="2")["matches"])

    def test_case_isolation(self):
        code = "seen = []\ndef f(n):\n seen.append(n)\n return seen"
        for value in (2, 3):
            self.assertTrue(self.run_case(code, str(value), expectedOutput=str([value]))["matches"])

    def test_unordered_checks_only_ignore_outer_order(self):
        for expected, match in (("[[3],[1,2],[3]]", True), ("[[3],[2,1],[3]]", False), ("[[3],[1,2]]", False)):
            trace = self.run_case("def f(): return [[1,2],[3],[3]]", expectedOutput=expected, unordered=True)
            self.assertEqual(trace["matches"], match)

    def test_excessive_printing_is_stopped(self):
        trace = trace_response({"code": "def f(): print('a' * 100001)"})
        self.assertIn("Console exceeded", trace["error"])
