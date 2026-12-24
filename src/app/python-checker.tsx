"use client";

import { useEffect, useRef, useState } from "react";
import { useTabDraft } from "./tab-drafts";
import {
  pythonCodeLimit,
  startPythonRun,
  type PythonResult,
} from "../lib/python-runner";

export function PythonChecker({
  draftId,
  checks,
  anyPair = false,
}: {
  draftId: string;
  checks: readonly string[];
  anyPair?: boolean;
}) {
  const [code, setCode, ready] = useTabDraft("python-ladder", draftId);
  const [runStatus, setRunStatus] = useState<"loading" | "running" | null>(
    null,
  );
  const [result, setResult] = useState<PythonResult | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  function run() {
    if (!code.trim() || stop.current) return;
    setResult(null);
    setRunStatus("loading");
    stop.current = startPythonRun(
      { source: code, checks, anyPair },
      () => setRunStatus("running"),
      (next) => {
        stop.current = null;
        setRunStatus(null);
        setResult(next);
      },
    );
  }
  const passed = result?.cases.filter((test) => test.passed).length;
  return (
    <div className="python-checker">
      <label className="dsa-label">
        Try it first <small>(runs locally; draft stays in this tab)</small>
        <textarea
          value={code}
          readOnly={!!runStatus || !ready}
          onChange={(e) => {
            setCode(e.target.value);
            if (!runStatus) setResult(null);
          }}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          maxLength={pythonCodeLimit}
          placeholder="Write your solve function here…"
          rows={9}
          aria-label="Try it first: Python editor"
        />
      </label>
      <div className="python-run-actions">
        <button
          type="button"
          disabled={!!runStatus || !code.trim()}
          onClick={run}
        >
          Run tests
        </button>
        {runStatus && (
          <button
            type="button"
            className="link"
            onClick={() => {
              stop.current?.();
              stop.current = null;
              setRunStatus(null);
              setResult({ cases: [], output: "", error: "Run stopped." });
            }}
          >
            Stop
          </button>
        )}
      </div>
      <p>
        Define <code>solve</code> with the arguments in the example. It runs
        real Python in this tab, using the standard library. The first run
        downloads the runtime.
      </p>
      {(runStatus || result) && (
        <div className="python-run-results" aria-label="Python test results">
          <p role="status">
            {runStatus === "loading"
              ? "Loading Python…"
              : runStatus === "running"
                ? "Running test cases…"
                : result?.error
                  ? "Run did not complete."
                  : `${passed} of ${result?.cases.length} tests passed.`}
          </p>
          {result?.error && <pre aria-label="Python error">{result.error}</pre>}
          {result?.cases.map((test, i) => (
            <div className="python-run-case" key={test.test}>
              <strong>
                {test.passed ? "Pass" : "Fail"} · Case {i + 1}
              </strong>
              <p>
                <code>{test.test}</code>
              </p>
              {test.error ? (
                <pre>{test.error}</pre>
              ) : (
                !test.passed && (
                  <p>
                    Got <code>{test.actual}</code>. Expected{" "}
                    <code>{test.expected}</code>.
                  </p>
                )
              )}
            </div>
          ))}
          {result?.output && (
            <details>
              <summary>Printed output</summary>
              <pre>{result.output}</pre>
            </details>
          )}
        </div>
      )}
      <details>
        <summary>Check your solution · view test cases</summary>
        <pre>{checks.join("\n")}</pre>
        {anyPair && (
          <p>
            For tests with a match, any valid pair of distinct indices passes.
          </p>
        )}
      </details>
    </div>
  );
}
