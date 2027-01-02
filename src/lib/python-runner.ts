export type PythonCase = {
  test: string;
  passed: boolean;
  actual?: string;
  expected?: string;
  error?: string;
};
export type PythonResult = {
  cases: PythonCase[];
  output: string;
  error?: string;
};
export const pythonCodeLimit = 16000;
const CDN = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";

// This is a formative runner, not a trusted grader. Only the learner's own
// browser runs the code. The frame has an opaque origin and the worker has no
// app credentials, DOM, or bridge to app actions.
export const pythonHarness = String.raw`
import ast
import json
import reprlib
import traceback

def _describe(problem):
    return "".join(traceback.format_exception_only(type(problem), problem)).strip()[-1000:]

def _run(data):
    results = []
    try:
        submission = compile(data["source"], "<your solution>", "exec")
    except (SyntaxError, ValueError) as error:
        return {"cases": [], "error": _describe(error)}
    for text in data["checks"]:
        item = {"test": text, "passed": False}
        results.append(item)
        try:
            if data.get("lab"):
                # Project lessons use named assertions against multiple related functions.
                # Run these in the same isolated browser worker, with fresh state per test.
                scope = {"__name__": "__main__"}
                exec(submission, scope)
                exec(compile(text, "<lab check>", "exec"), scope)
                item["passed"] = True
                continue
            node = ast.parse(text).body[0]
            compare = node.test
            call = compare.left
            expected = ast.literal_eval(compare.comparators[0])
            item["expected"] = reprlib.repr(expected)
            # Each test gets fresh globals and fresh input objects.
            scope = {"__name__": "__solution__"}
            exec(submission, scope)
            if not callable(scope.get("solve")):
                raise ValueError("Define a function named solve with the signature shown above.")
            got = eval(compile(ast.Expression(call), "<test case>", "eval"), scope)
            item["actual"] = reprlib.repr(got)
            op = compare.ops[0]
            if data["anyPair"] and expected:
                nums, target = [ast.literal_eval(arg) for arg in call.args]
                item["expected"] = "Any pair of distinct indices that adds to " + str(target)
                item["passed"] = (
                    isinstance(got, (list, tuple)) and len(got) == 2
                    and all(type(index) is int and 0 <= index < len(nums) for index in got)
                    and got[0] != got[1] and nums[got[0]] + nums[got[1]] == target
                )
            else:
                item["passed"] = got is expected if isinstance(op, ast.Is) else bool(got == expected)
        except BaseException as error:
            item["error"] = _describe(error)
    return {"cases": results}

json.dumps(_run(json.loads(request_json)))
`;

const workerCode = `
self.onmessage = async ({data}) => {
  try {
    importScripts(${JSON.stringify(CDN + "pyodide.js")});
    const python = await loadPyodide({indexURL: ${JSON.stringify(CDN)}, jsglobals: Object.create(null)});
    if (data.scalerLab) {
      await python.loadPackage("scikit-learn");
      python.runPython("from sklearn.preprocessing import StandardScaler");
    }
    postMessage({kind: "running"});
    const maxOutput = 2500;
    const decoder = new TextDecoder();
    let output = "", truncated = false, remaining = maxOutput;
    const write = (bytes) => {
      if (remaining > 0) {
        output += decoder.decode(bytes.subarray(0, remaining), {stream: true});
      }
      if (bytes.length > remaining) truncated = true;
      remaining = Math.max(0, remaining - bytes.length);
      return bytes.length;
    };
    python.setStdout({write});
    python.setStderr({write});
    const globals = python.globals.get("dict")();
    globals.set("request_json", JSON.stringify(data));
    try {
      const result = JSON.parse(python.runPython(${JSON.stringify(pythonHarness)}, {globals}));
      postMessage({kind: "result", ...result, output: output + decoder.decode() + (truncated ? "\\n[Output truncated]" : "")});
    } finally {
      globals.destroy();
    }
  } catch {
    postMessage({kind: "error"});
  }
};
`;
const sandboxPage = `<!doctype html>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' ${CDN}; connect-src ${CDN}; worker-src blob:; base-uri 'none'; form-action 'none'">
<script>
addEventListener("message", (event) => {
  if (event.source !== parent || event.ports.length !== 1) return;
  const port = event.ports[0];
  const url = URL.createObjectURL(new Blob([${JSON.stringify(workerCode)}], {type: "text/javascript"}));
  try {
    const worker = new Worker(url);
    port.onmessage = () => worker.terminate();
    worker.onmessage = ({data}) => {
      port.postMessage(data);
      if (data.kind !== "running") worker.terminate();
    };
    worker.onerror = () => { port.postMessage({kind: "error"}); worker.terminate(); };
    worker.postMessage(event.data);
  } catch {
    port.postMessage({kind: "error"});
  } finally {
    URL.revokeObjectURL(url);
  }
}, {once: true});
</script>`;

// JavaScript also runs in an opaque frame. Only the worker receives the submission.
const jsHarness = String.raw`
;self.onmessage = ({data}) => {
  const cases = data.examples.map(([x, y]) => {
    const test = "solve(" + JSON.stringify(x) + ")";
    const expected = JSON.stringify(y);
    try {
      const actual = JSON.stringify(solve(x));
      return {test, expected, actual: (actual ?? "undefined").slice(0,500), passed: actual === expected};
    } catch (error) {
      return {test, expected, passed:false, error:String(error).slice(0,500)};
    }
  });
  postMessage({kind:"result", cases, output:""});
};`;
const jsPage = sandboxPage
  .replace("'wasm-unsafe-eval' " + CDN + "; connect-src " + CDN, "; connect-src 'none'")
  .replace(JSON.stringify(workerCode), () => "event.data.source, " + JSON.stringify("\n" + jsHarness))
  .replace("worker.postMessage(event.data);", 'port.postMessage({kind:"running"}); worker.postMessage(event.data);')
  .replace('worker.onerror = () => { port.postMessage({kind: "error"})', 'worker.onerror = e => { port.postMessage({kind:"result", cases:[], output:"", error:e.message || "Check JavaScript syntax."})');

export function startPythonRun(
  input: { source: string; checks: readonly string[]; anyPair: boolean; lab?: boolean; scalerLab?: boolean; examples?: [unknown,unknown][] },
  onRunning: () => void,
  onDone: (result: PythonResult) => void,
) {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.title = input.examples ? "Isolated JavaScript runner" : "Isolated Python runner";
  frame.sandbox.add("allow-scripts");
  frame.referrerPolicy = "no-referrer";
  const channel = new MessageChannel();
  let closed = false;
  let timer = window.setTimeout(
    () => fail(input.examples ? "JavaScript did not start." : "Python did not load. Check your connection and try again."),
    input.scalerLab ? 120000 : 35000,
  );

  function stop() {
    if (closed) return;
    closed = true;
    window.clearTimeout(timer);
    channel.port1.postMessage({ stop: true });
    channel.port1.close();
    frame.remove();
  }
  function finish(result: PythonResult) {
    if (closed) return;
    stop();
    onDone(result);
  }
  function fail(error: string) {
    finish({ cases: [], output: "", error });
  }
  channel.port1.onmessage = ({ data }) => {
    if (closed) return;
    if (data?.kind === "running") {
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () =>
          fail(
            "Run stopped after 5 seconds. Check for an infinite loop or a slow solution.",
          ),
        5000,
      );
      onRunning();
    } else if (data?.kind === "result" && Array.isArray(data.cases)) {
      finish({ cases: data.cases, output: data.output, error: data.error });
    } else {
      fail(
        input.examples ? "The JavaScript runner could not start." : "The Python runner could not start. Try again or check that your network allows the runtime download.",
      );
    }
  };
  frame.onload = () => {
    if (!closed) frame.contentWindow?.postMessage(input, "*", [channel.port2]);
  };
  frame.srcdoc = input.examples ? jsPage : sandboxPage;
  document.body.append(frame);
  return stop;
}
