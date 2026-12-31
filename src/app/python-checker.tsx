"use client";

import { useEffect, useRef, useState } from "react";
import { useTabDraft } from "./tab-drafts";
import {
  pythonCodeLimit,
  startPythonRun,
  type PythonResult,
} from "../lib/python-runner";

export function PythonChecker({
  signature,
  onPass,
  draftId,
  checks,
  anyPair = false,
}: {
  signature: string;
  onPass: () => void;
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
    if (!ready || !code.trim() || stop.current) return;
    setResult(null);
    setRunStatus("loading");
    stop.current = startPythonRun(
      { source: code, checks, anyPair },
      () => setRunStatus("running"),
      (next) => {
        stop.current = null;
        setRunStatus(null);
        setResult(next);
        if (
          !next.error &&
          next.cases.length === checks.length &&
          next.cases.every((c) => c.passed)
        )
          onPass();
      },
    );
  }
  const passed = result?.cases.filter((test) => test.passed).length;
  return (
    <div className="python-checker">
      <label className="dsa-label">
        <code>{signature}</code> <small>Python · Ctrl/⌘ + Enter to run</small>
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
          placeholder={signature + "\n    # Write your solution here"}
          onKeyDown={(e) => {
            if (!ready || runStatus) return;
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              run();
            }
            if (
              e.key === "Tab" &&
              !e.shiftKey &&
              !e.ctrlKey &&
              !e.metaKey &&
              !e.altKey
            ) {
              e.preventDefault();
              const el = e.currentTarget;
              const { selectionStart: from, selectionEnd: to } = el;
              if (code.length - (to - from) + 4 > pythonCodeLimit) return;
              setCode(code.slice(0, from) + "    " + code.slice(to));
              setResult(null);
              requestAnimationFrame(() =>
                el.setSelectionRange(from + 4, from + 4),
              );
            }
          }}
          rows={8}
          aria-label="Python editor"
        />
      </label>
      <div className="python-run-actions">
        <span>Local Python · {checks.length} tests</span>
        <button
          type="button"
          className="solid"
          disabled={!ready || !!runStatus || !code.trim()}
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
        <summary>View test cases</summary>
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
