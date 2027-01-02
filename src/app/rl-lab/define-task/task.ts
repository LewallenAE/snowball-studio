export const revision = "646da0f072a8afef6a980aa427a710311e67eb9d";
export const repo = "https://github.com/scikit-learn/scikit-learn";
export const issue = repo + "/issues/35070";
export const docs =
  repo + "/blob/" + revision + "/sklearn/preprocessing/_data.py#L849-L855";
export const labels = [
  "Define the job",
  "Reproduce the report",
  "Establish ground truth",
  "Challenge the measurement",
  "Review the task",
];

export const setup = `import numpy as np
import sklearn
from sklearn.preprocessing import StandardScaler

gap = np.nan
first = [[2., 10.], [6., 14.]]
second = [[gap, 18.], [gap, 22.]]
batches = [first, second]`;
export const observe = `print("scikit-learn", sklearn.__version__)
model = StandardScaler()
for batch in batches:
    model.partial_fit(batch)
    print("mean", model.mean_, "variance", model.var_)
print("probe", model.transform([[6., 16.]]))`;
export const truth = `def expected_variance(rows):
    return np.nanvar(rows, axis=0, ddof=0)`;
export const compare = `def accepts(actual, expected):
    return np.allclose(actual, expected, equal_nan=False)`;
export const start = {
  instruction: "",
  observe: observe.replace(
    "model.partial_fit(batch)",
    "...  # Update the same scaler",
  ),
  truth: truth.replace(
    "np.nanvar(rows, axis=0, ddof=0)",
    "...  # Population variance of each feature",
  ),
  compare: compare.replace(
    "np.allclose(actual, expected, equal_nan=False)",
    "...  # Compare both columns",
  ),
  scope: "",
  rationale: "",
};
export type Draft = typeof start;
export const reference: Draft = {
  instruction:
    "Repair StandardScaler.partial_fit for dense numeric batches. Once a feature has valid observations, a later batch with no observations for that feature must preserve its learned statistics while the other features continue to update. Submit a patch and regression tests.",
  observe,
  truth,
  compare,
  scope:
    "Use the default scaler with unweighted, dense float64 data. Each feature has at least two distinct observations in the first batch. After every update, variance for each feature must match the population variance of all its non-missing values seen so far. This includes uninterrupted data and features that resume after a gap. Preserve the public API.",
  rationale:
    "This task tests the ability to repair per-feature statistics across incremental updates. An implementation that skips the entire batch protects the missing feature but fails to learn from the active one. Comparing every feature after each update catches that error. Passing these cases alone cannot establish general streaming ML competence.",
};
export const checkObservation = `assert hasattr(model, "var_"), "Call partial_fit on each batch using the same instance."
np.testing.assert_allclose(model.mean_, [4., 16.], err_msg="Did both batches reach one scaler?")
print("Observed a non-finite variance:", not np.isfinite(model.var_).all())`;
export const checkTruth = `rows = np.concatenate(batches, axis=0)
expected = expected_variance(rows)
print("Independent target", expected)
assert np.shape(expected) == (2,), "One variance per column. Which axis contains the rows?"
np.testing.assert_allclose(expected, [4., 20.], err_msg="Ignore missing readings and divide by the observed count.")
np.testing.assert_allclose(expected_variance([[1., 0.],[3., 2.],[gap, 4.]]), [1., 8/3], err_msg="Compute from the supplied rows each time.")`;
export const challenge = `for name, candidate, verdict in [
    ("Complete repair", [4., 20.], True),
    ("Skip whole batch", [4., 4.], False),
    ("Reset first column", [0., 20.], False),
    ("Reported failure", [gap, 20.], False),
    ("Rounding noise", [4., 20.00000001], True),
]:
    result = bool(accepts(np.array(candidate), expected))
    print(name, "→", "accept" if result else "reject")
    assert result == verdict, "Reconsider " + name + ". Compare every feature, allowing floating-point noise."`;

// Probe the public estimator after every prefix. Rows are never passed to the agent's prompt.
const probe = `import warnings
import sys

cases = {
    "missing-left": batches,
    "missing-right": [[[10., 2.], [14., 6.]], [[18., gap], [22., gap]]],
    "resumes": batches + [[[10., 26.], [14., 30.]]],
    "complete": [first, [[10., 18.], [14., 22.]]],
    "partial-gap": [first, [[gap, 18.], [10., 22.]]],
}

def replay():
    print("scikit-learn", sklearn.__version__, sklearn.__file__)
    failed = []
    for name, stream in cases.items():
        scaler = StandardScaler()
        rows = []
        for index, batch in enumerate(stream, 1):
            rows.extend(batch)
            with warnings.catch_warnings(record=True) as notes:
                warnings.simplefilter("always")
                scaler.partial_fit(batch)
            want = expected_variance(rows)
            got = scaler.var_
            if not accepts(got, want):
                if name not in failed:
                    failed.append(name)
                print(name, "batch", index, "expected", want, "observed", got,
                      "warnings", len(notes))
        if name not in failed:
            print(name, "PASS")
    print(len(cases) - len(failed), "of", len(cases), "streams passed")
    return failed`;

export function runCode(d: Draft, stage: number) {
  if (stage === 1) return [setup, d.observe, checkObservation].join("\n\n");
  const test = [setup, d.truth, checkTruth];
  if (stage === 2) return test.join("\n\n");
  test.push(d.compare, challenge);
  if (stage === 4) test.push(probe, "replay()");
  return test.join("\n\n");
}
export function brief(d: Draft) {
  return (
    [d.instruction.trim(), d.scope.trim()].filter(Boolean).join("\n\n") + "\n"
  );
}
export function taskFiles(d: Draft) {
  return {
    "instruction.md": brief(d),
    "review/decision.md": d.rationale,
    "review/reproduce.py": [setup, d.observe].join("\n\n"),
    "review/variance_probe.py": [
      setup,
      d.truth,
      checkTruth,
      d.compare,
      challenge,
      probe,
      'if __name__ == "__main__":\n    sys.exit(int(bool(replay())))',
    ].join("\n\n"),
    "review/source.json": JSON.stringify(
      {
        issue,
        repo,
        revision,
        release: "1.8.0",
        browser: "1.6.1",
        scope: "Dense streaming variance",
        status: "Task definition draft",
      },
      null,
      2,
    ),
    "README.md": `# Streaming variance · task definition

Give only instruction.md and the clean source tree to the agent. Keep review/ private. Never mount this entire folder as the agent workspace.

## Reproduce the baseline with uv

    uv run --no-project --python 3.12 --with scikit-learn==1.8.0 --with numpy==2.3.5 --with scipy==1.17.0 python review/reproduce.py
    uv run --no-project --python 3.12 --with scikit-learn==1.8.0 --with numpy==2.3.5 --with scipy==1.17.0 python review/variance_probe.py

The probe exits 1 when any stream fails. Check the import path before interpreting a result. The pinned commands run against release wheels. A patched checkout must be built and installed in its own isolated evaluation environment before running the probe there. Browser rehearsal uses Pyodide and scikit-learn 1.6.1.

## Prepare the clean source

    git clone --depth 1 --branch 1.8.0 ${repo}.git source
    git -C source rev-parse HEAD

Expected revision ${revision}. Keep the issue discussion and solution hints out of the agent workspace. The task is public, so report possible contamination. The five streams are probes of a single task, not five independent samples. A trusted reference patch, regression suite and isolated agent environment are still required before training.
`,
  };
}
export function builder(d: Draft) {
  return `"""Run with Python 3 to materialize this Snowball task draft. Does not execute submitted code."""
import json
from pathlib import Path
from tempfile import mkdtemp

files = json.loads(${JSON.stringify(JSON.stringify(taskFiles(d)))})
root = Path(mkdtemp(prefix="streaming-variance-", dir="."))
for name, body in files.items():
    target = root / name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(body, encoding="utf-8")
print(root.resolve())
`;
}
