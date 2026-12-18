// One active case at a time. Terminating the worker also interrupts code
// outside the line tracer, including an infinite loop at module scope.
let worker;
let pending;

export function cancelPendingRun() {
  if (pending) stopRunner();
}

export function stopRunner(message = "Run stopped.") {
  if (worker) {
    worker.onmessage = null;
    worker.onerror = null;
    worker.terminate();
  }
  worker = undefined;
  if (pending) {
    clearTimeout(pending.timer);
    pending.reject(new Error(message));
    pending = undefined;
  }
}

export function runTraceInBrowser(payload) {
  if (pending) return Promise.reject(new Error("A trace is already running."));
  if (!worker) {
    worker = new Worker(new URL("./traceWorker.js", import.meta.url), { type: "module" });
    worker.onerror = (event) => stopRunner(event.message || "Could not start Python. Retry the run.");
    worker.onmessage = ({ data }) => {
      if (!pending) return;
      clearTimeout(pending.timer);
      if (data.type === "running") {
        pending.timer = setTimeout(() => stopRunner("Time limit exceeded. Check for an infinite loop."), 8000);
      } else if (data.type === "result") {
        pending.resolve(data.result);
        pending = undefined;
      } else {
        stopRunner(data.message || "Python failed to load. Retry the run.");
      }
    };
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => stopRunner("Python took too long to start. Retry the run."), 60000);
    pending = { resolve, reject, timer };
    const indexURL = new URL(`./${__PYODIDE_DIR__}/`, document.baseURI).href;
    worker.postMessage({ payload, indexURL });
  });
}
