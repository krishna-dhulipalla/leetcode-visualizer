import runnerSource from "../server/python_trace_runner.py?raw";

let runtime;

self.onmessage = async ({ data: { payload, indexURL } }) => {
  try {
    if (!runtime) {
      const { loadPyodide } = await import(/* @vite-ignore */ indexURL + "pyodide.mjs");
      runtime = await loadPyodide({ indexURL });
      runtime.globals.set("__PYODIDE_RUNNER__", true);
      runtime.runPython(runnerSource);
    }
    self.postMessage({ type: "running" });
    runtime.globals.set("__trace_payload", JSON.stringify(payload));
    const result = runtime.runPython("json.dumps(trace_response(json.loads(__trace_payload)), allow_nan=False)");
    self.postMessage({ type: "result", result: JSON.parse(result) });
  } catch (error) {
    self.postMessage({ type: "error", message: error.message });
  }
};
