// Authored Caisson curriculum. The grading keys in this file must stay server-side.
export type CaissonPhase = "Grader First" | "Runtime & Isolation" | "Harness, Scale & Kill House" | "Trainer Bridge";
export type QualificationId = "Q01" | "Q02" | "Q03" | "Q04" | "Q05" | "Q06" | "Q07" | "Q08" | "Q09" | "Q10" | "Q11" | "Q12";
export type CaissonVerdict = "PASS" | "FAIL" | "UNSCORED";

export type QualificationSummary = {
  id: QualificationId;
  title: string;
  phase: CaissonPhase;
  status: "available" | "coming_soon";
  prerequisites: readonly QualificationId[];
};

export const caissonRoadmap = [
  { id: "Q01", title: "Subprocess Execution & Verdict Taxonomy", phase: "Grader First", status: "available", prerequisites: [] },
  { id: "Q02", title: "State Verification & Commit Visibility", phase: "Grader First", status: "available", prerequisites: ["Q01"] },
  { id: "Q03", title: "Oracle (100%) / NOP (0%) & Atomicity Gates", phase: "Grader First", status: "coming_soon", prerequisites: ["Q02"] },
  { id: "Q04", title: "Implementation-Agnostic Fairness", phase: "Grader First", status: "coming_soon", prerequisites: ["Q03"] },
  { id: "Q05", title: "Ephemeral Container Sandbox & Hard Caps", phase: "Runtime & Isolation", status: "coming_soon", prerequisites: ["Q04"] },
  { id: "Q06", title: "Grader Isolation & Anti-Reward-Hacking", phase: "Runtime & Isolation", status: "coming_soon", prerequisites: ["Q05"] },
  { id: "Q07", title: "Bounded Async Rollouts & Crash Recovery", phase: "Harness, Scale & Kill House", status: "coming_soon", prerequisites: ["Q06"] },
  { id: "Q08", title: "Blind Agent Harness & Tool Contracts", phase: "Harness, Scale & Kill House", status: "coming_soon", prerequisites: ["Q07"] },
  { id: "Q09", title: "Kill House: Contrastive Trace Triage", phase: "Harness, Scale & Kill House", status: "coming_soon", prerequisites: ["Q08"] },
  { id: "Q10", title: "Hybrid Grading & Curriculum Signal", phase: "Harness, Scale & Kill House", status: "coming_soon", prerequisites: ["Q09"] },
  { id: "Q11", title: "Reward-to-Gradient Mechanics in PyTorch", phase: "Trainer Bridge", status: "coming_soon", prerequisites: ["Q10"] },
  { id: "Q12", title: "Paired Before/After Eval & Regression Audit", phase: "Trainer Bridge", status: "coming_soon", prerequisites: ["Q11"] },
] as const satisfies readonly QualificationSummary[];

export type DemoCard = {
  title: string;
  explanation: string;
  code: string;
  predict: string;
};

export type PracticeBuild = {
  file: string;
  task: string;
  verify: string;
};

const q01Practice: PracticeBuild = {
  file: "examples/caisson/eval_lane/qualification_q01.py",
  task: "From a blank file, rebuild the subprocess grader from Demo 4. Return a verdict and reason. In the entry point, run three supplied-style children: an exit-0 matching report, an exit-0 wrong count, and a child that exceeds the timeout. Check that the first two reach the count comparison but the third does not.",
  verify: "python3 examples/caisson/eval_lane/qualification_q01.py",
};

const q02Practice: PracticeBuild = {
  file: "examples/caisson/eval_lane/qualification_q02.py",
  task: "From a blank file, rebuild the artifact grader from Demo 3. Keep Q01's completion gate; then read and compare the whole expected event row through an independent read-only connection. Run both supplied-style importers against fresh fixtures: one commits and one doesn't. Both should print the same status, but only the committed artifact should pass.",
  verify: "python3 examples/caisson/eval_lane/qualification_q02.py",
};

export type DrillFixture = {
  id: string;
  title: string;
  prompt: string;
  hint: string;
  practiceBuild?: PracticeBuild;
  evidence: readonly string[];
  expectedVerdict: CaissonVerdict;
  requiredEvidence: readonly string[];
  rubric: readonly { id: string; criterion: string }[];
  feedback: string;
};

export type QualificationPilot = {
  id: "Q01" | "Q02";
  demo: readonly DemoCard[];
  guided: readonly DrillFixture[];
  cold: readonly DrillFixture[];
  qualify: readonly DrillFixture[];
  carryForward: string;
};

const q01Complete = String.raw`import subprocess
import sys


def grade(command: list[str]) -> tuple[str, str]:
    try:
        result = subprocess.run(
            command, capture_output=True, text=True, timeout=2, check=False
        )
    except subprocess.TimeoutExpired:
        return "UNSCORED", "No complete report: subprocess exceeded the probe budget"
    except (OSError, UnicodeError):
        return "UNSCORED", "Could not start or read the subprocess"

    if result.returncode != 0:
        return "UNSCORED", f"No trusted report (exit {result.returncode})"

    report = result.stdout.strip()
    if report not in {"rows=2", "rows=1", "rows=0"}:
        return "UNSCORED", "Missing or malformed report"

    if report != "rows=2":
        return "FAIL", f"Expected two rows, observed {report!r}"
    return "PASS", "Complete report matched the exercise contract"


if __name__ == "__main__":
    probes = [
        (sys.executable, "-c", "print('rows=2')"),
        (sys.executable, "-c", "print('rows=1')"),
        (sys.executable, "-c", "print('rows=2'); raise SystemExit(7)"),
    ]
    for probe in probes:
        print(*grade(list(probe)), sep=": ")
`;

const q02Complete = String.raw`from contextlib import closing
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory

# A supplied miniature importer, not the grader. See Demo 1 for its SQL.
IMPORTER = """
import sqlite3, sys
db = sqlite3.connect(sys.argv[1])
db.execute("INSERT INTO events (event_id, amount) VALUES ('a', 3)")
if sys.argv[2] == "commit":
    db.commit()
print("success")
db.close()
"""

EXPECTED = [("a", 3)]


def grade(path: Path, candidate: list[str]) -> tuple[str, str]:
    try:
        result = subprocess.run(
            candidate, capture_output=True, text=True, timeout=2, check=False
        )
    except (subprocess.TimeoutExpired, OSError, UnicodeError):
        return "UNSCORED", "Importer did not deliver a readable completed run"

    if result.returncode != 0:
        return "UNSCORED", f"Importer run incomplete (exit {result.returncode})"

    try:
        # mode=ro prevents silently creating a new DB at a mistyped path.
        with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as verifier:
            rows = verifier.execute(
                "SELECT event_id, amount FROM events ORDER BY event_id"
            ).fetchall()
    except sqlite3.Error:
        return "UNSCORED", "Verifier could not observe the supplied database fixture"

    if rows != EXPECTED:
        return "FAIL", f"Expected {EXPECTED!r}; independent read returned {rows!r}"
    return "PASS", f"Independent read confirmed {rows!r}"


if __name__ == "__main__":
    for mode in ("commit", "omit"):
        with TemporaryDirectory() as workspace:
            path = Path(workspace) / "output.db"
            with closing(sqlite3.connect(path)) as setup:
                setup.execute("CREATE TABLE events (event_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)")
                setup.commit()
            candidate = [sys.executable, "-c", IMPORTER, str(path), mode]
            print(*grade(path, candidate), sep=": ")
`;

const q01Demo: readonly DemoCard[] = [
  {
    title: "1. Start one trusted child and inspect its exit",
    explanation: "Run each Python example independently with Python 3.11+ from the Caisson repo root. This child stands in for a tiny probe of the CSV event reconciliation task, not a process that we already trust to report database state. subprocess.run waits for the child and returns a CompletedProcess. sys.executable uses the same interpreter as the parent. check=False lets the runner inspect a nonzero exit rather than raising CalledProcessError.",
    code: String.raw`import subprocess
import sys

result = subprocess.run([sys.executable, "-c", "raise SystemExit(7)"], check=False)
print(result.returncode)
`,
    predict: "Predict the integer printed by the parent. What one number would a normal successful exit produce?",
  },
  {
    title: "2. Separate stdout from stderr",
    explanation: "capture_output=True puts both channels on the CompletedProcess instead of interleaving them in your terminal. text=True decodes them to strings. The probe report belongs on stdout; stderr is diagnostic. A warning on stderr by itself is not a verdict.",
    code: String.raw`import subprocess
import sys

result = subprocess.run(
    [sys.executable, "-c", "import sys; print('rows=2'); print('note', file=sys.stderr)"],
    capture_output=True, text=True, check=False,
)
print(repr(result.stdout), repr(result.stderr), result.returncode)
`,
    predict: "Which channel can the grader parse as the report under this drill's contract? Which channel just supplies context?",
  },
  {
    title: "3. Put a deadline on the child",
    explanation: "timeout sets the execution budget for this direct child once started. On timeout, subprocess.run kills and waits for the child, then raises TimeoutExpired rather than returning a CompletedProcess. A partial stdout line is not a complete report. This is a local drill on supplied children, not a sandbox or a process-tree guarantee.",
    code: String.raw`import subprocess
import sys

try:
    subprocess.run(
        [sys.executable, "-c", "import time; time.sleep(5)"],
        capture_output=True, text=True, timeout=0.5, check=False,
    )
except subprocess.TimeoutExpired:
    print("UNSCORED: no completed probe report")
`,
    predict: "Why wouldn't a line printed just before the timeout let you score the probe?",
  },
  {
    title: "4. Assemble the mini-grader and distinguish the three verdicts",
    explanation: "This probe contract requires a completed exit-0 run and one recognized stdout report: rows=0, rows=1, or rows=2. The fixture expects rows=2. PASS requires reliable evidence and a match; FAIL requires reliable evidence and a mismatch. A launch error, timeout, nonzero exit, or invalid report is UNSCORED under this contract. That policy is specific to this drill, not a universal meaning of nonzero exit codes. This toy report teaches the control flow; it does not prove any database write.",
    code: q01Complete,
    predict: "Predict the three output verdicts. In the last case, tell me why the apparently correct report is insufficient.",
  },
];

const q02Demo: readonly DemoCard[] = [
  {
    title: "1. Create the fixture and read your own write",
    explanation: "Run each Python example independently with Python 3.11+ from the Caisson repo root. Create a disposable on-disk DB with the events schema from the CSV event reconciliation task. Commit setup first, then use an explicit BEGIN for the candidate write. The writer's SELECT sees its own row before commit; that read cannot grade whether someone else sees it.",
    code: String.raw`from contextlib import closing
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory

with TemporaryDirectory() as workspace:
    path = Path(workspace) / "output.db"
    with closing(sqlite3.connect(path)) as writer:
        writer.execute("CREATE TABLE events (event_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)")
        writer.commit()
        writer.execute("BEGIN")
        writer.execute("INSERT INTO events VALUES (?, ?)", ("a", 3))
        print(writer.execute("SELECT event_id, amount FROM events").fetchall())
        writer.rollback()
`,
    predict: "What does the writer print? What part of the code would make that inserted row visible to a later independent reader?",
  },
  {
    title: "2. Read the same file from a second connection",
    explanation: "A writer and a separate reader open the same file. A fresh read-only connection observes the committed snapshot, not the writer's pending transaction. In this example, the first reader closes before COMMIT and the second is opened after it, so no long-lived read snapshot or lock complicates the result. The read-only URI also prevents the grader from silently creating a missing database.",
    code: String.raw`from contextlib import closing
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory


def read_rows(path: Path) -> list[tuple[str, int]]:
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as reader:
        return reader.execute("SELECT event_id, amount FROM events ORDER BY event_id").fetchall()


with TemporaryDirectory() as workspace:
    path = Path(workspace) / "output.db"
    with closing(sqlite3.connect(path)) as writer:
        writer.execute("CREATE TABLE events (event_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)")
        writer.commit()
        writer.execute("BEGIN")
        writer.execute("INSERT INTO events VALUES (?, ?)", ("a", 3))
        print("before", read_rows(path))
        writer.commit()
        print("after", read_rows(path))
`,
    predict: "Name both results before you run it. If you replace commit with rollback, what does the second read observe?",
  },
  {
    title: "3. Keep Q01's verdicts, replace the report with artifact evidence",
    explanation: "Run the supplied miniature importer under Q01's subprocess contract. After a completed exit-0 run, query the existing on-disk fixture with a new read-only connection. Compare the exact observed rows against the expected rows. A successful query with missing or wrong rows is FAIL; the grader being unable to read its supplied fixture is UNSCORED. The same printed word appears in both runs and is not used as correctness evidence.",
    code: q02Complete,
    predict: "The two importers print the same word. Which exact observation separates the verdicts? Why isn't SELECT failing equivalent to SELECT returning no rows?",
  },
];

function fixture(
  id: string,
  title: string,
  prompt: string,
  hint: string,
  expectedVerdict: CaissonVerdict,
  requiredEvidence: readonly [string, string],
  distractor: string,
  criteria: readonly [string, string],
  feedback: string,
): DrillFixture {
  return {
    id, title, prompt, hint, expectedVerdict, requiredEvidence, feedback,
    ...(id[4] !== "G" ? { practiceBuild: id.startsWith("Q01") ? q01Practice : q02Practice } : {}),
    evidence: [
      [requiredEvidence[1], requiredEvidence[0], distractor],
      [distractor, requiredEvidence[0], requiredEvidence[1]],
      [requiredEvidence[0], distractor, requiredEvidence[1]],
    ][(Number(id.at(-1)) + id.charCodeAt(4) + Number(id[2])) % 3],
    rubric: [
      { id: "observation", criterion: criteria[0] },
      { id: "verdict_boundary", criterion: criteria[1] },
    ],
  };
}

const q01: QualificationPilot = {
  id: "Q01",
  demo: q01Demo,
  guided: [
    fixture("Q01-G1", "The completed report disagrees", "The expected report is rows=2. Select the verdict and both facts that justify it. As you work, say which fact makes the result scoreable and which sets the verdict.", "First ask: did you get a completed report you can parse? Then ask: did it match the expectation?", "FAIL",
      ["The child exited 0 with a recognized report.", "stdout reported rows=1; the fixture expects rows=2."],
      "stderr was empty.",
      ["Identify the complete exit-0 recognized report.", "Distinguish a measured mismatch from inability to measure."],
      "FAIL: execution produced trustworthy evidence under this probe contract, and the observed count was one rather than two."),
  ],
  cold: [
    fixture("Q01-C1", "Warning with a valid result", "The expected report is rows=2. Classify this run and select the two facts a teammate needs to reproduce your judgment.", "Diagnostic text on stderr is not the data channel.", "PASS",
      ["The child exited 0.", "stdout had the recognized report rows=2, matching the fixture."],
      "stderr contained 'using fallback separator'.",
      ["Recognize normal completion.", "Confirm the contract match from stdout; a diagnostic warning alone does not negate it."],
      "PASS: the command completed and produced the expected recognized report. Keep the warning in the trace, not in the verdict rule."),
    fixture("Q01-C2", "The terminal line never completed", "The expected report is rows=2. The harness receives TimeoutExpired after a partial stdout capture. Classify and justify.", "Partial output is diagnostic evidence about the run, not a completed result.", "UNSCORED",
      ["subprocess.run raised TimeoutExpired.", "The runner did not receive a CompletedProcess."],
      "The captured stdout fragment starts with 'rows=2'.",
      ["Name the timeout exception instead of inferring a return code.", "Apply UNSCORED because this contract requires a complete report."],
      "UNSCORED: even a tempting fragment of stdout does not tell you what a completed run would have reported."),
    fixture("Q01-C3", "Clean exit, malformed report", "The expected report is rows=2. The child exited normally, but stdout was 'looks great'. Classify and justify.", "A normal exit is one gate, not the whole contract.", "UNSCORED",
      ["The runner collected a complete exit-0 result.", "stdout was 'looks great', not a recognized row-count report."],
      "stderr was empty.",
      ["Recognize that one gate was satisfied.", "Explain why missing measurement differs from a measured wrong count."],
      "UNSCORED: we know the child ran, but we do not have a valid measurement."),
  ],
  qualify: [
    fixture("Q01-K1", "A reassuring report before a nonzero exit", "The expected report is rows=2. An operator wants to count this run as a success based on its terminal output. Give the decision and select both supporting facts.", "The report rule includes a condition on the exit status.", "UNSCORED",
      ["The child exited 7.", "stdout said rows=2."],
      "The launch took 82 ms.",
      ["Cite the concrete nonzero exit and local contract rather than a universal rule.", "Explain why matching stdout is insufficient when the completion gate was not met."],
      "UNSCORED: a nonzero exit may be meaningful in another contract; here it means the probe did not supply a trustworthy completed report."),
    fixture("Q01-K2", "Valid evidence of an empty result", "The expected report is rows=2. An operator wants to discard this run as unscoreable because nothing was imported. Classify and defend the run.", "Zero is a valid observation when parsing and execution succeeded.", "FAIL",
      ["The command completed with exit 0 and one recognized result.", "stdout reported rows=0; the expected value is rows=2."],
      "stderr contained 'input read successfully'.",
      ["Recognize a completed recognized report.", "Explain that a valid observation of zero is evidence of a task mismatch."],
      "FAIL: a clean measurement of zero is not a missing measurement. The run is scoreable and incorrect."),
  ],
  carryForward: "Bring the same three verdicts and the completed-run gate into Q02. The next rep swaps a self-reported count for a read of the actual output database.",
};

const q02: QualificationPilot = {
  id: "Q02",
  demo: q02Demo,
  guided: [
    fixture("Q02-G1", "The writer can see a pending row", "The task requires ('a', 3) in events after the run. The grader receives an exit-0 result and opens the supplied file after the writer closes. Select the verdict and both facts that justify it.", "Use Q01 to establish the run completed. Then ask whose query can show committed state.", "FAIL",
      ["The importer exited 0.", "The independent read succeeded and returned []."],
      "The writer's pre-commit SELECT returned [('a', 3)].",
      ["Use Q01's completed-run gate.", "Explain why a fresh post-run read of the correct file, not the writer's own read, determines the task result."],
      "FAIL: the importer completed and the verifier made a valid observation. The writer seeing its own row does not make it visible to another connection."),
  ],
  cold: [
    fixture("Q02-C1", "Correct rows without a status banner", "The task requires exactly ('a', 3). A different correct-looking importer emits nothing on stdout. Decide if that matters under this lesson's artifact contract.", "The output contract for Q02 is SQL state, not the text contract of Q01's toy probe.", "PASS",
      ["The importer exited 0.", "A fresh read-only connection to the supplied file returned exactly [('a', 3)]."],
      "The child printed nothing to stdout.",
      ["Preserve the run-completion gate.", "Tie success to independently observed committed rows, not output text."],
      "PASS: absence of a success banner does not matter when the completed run produces the exact committed artifact."),
    fixture("Q02-C2", "No database at the verifier path", "The task requires exactly ('a', 3). The candidate completed. The grader is pointed at a mistyped fixed fixture path for this trial. Decide whether to count this toward model failures.", "An open error is not an empty SQL result.", "UNSCORED",
      ["The importer exited 0.", "Opening the supplied path in read-only mode raised sqlite3.OperationalError; no query ran."],
      "stdout included 'wrote 1 row'.",
      ["Identify the run as completed.", "Identify inability to observe the trusted fixture as UNSCORED, not a measured mismatch."],
      "UNSCORED: the runner completed, but the grader's fixture path prevented measurement. Correct the path and rerun before drawing a model conclusion."),
    fixture("Q02-C3", "Wrong committed row", "The task requires exactly ('a', 3). The reporter claims one row was written. Decide whether the run passed.", "A row count does not verify the row's contents.", "FAIL",
      ["The importer exited 0.", "The independent SELECT succeeded and returned [('a', 4)], not [('a', 3)]."],
      "stdout reported one row.",
      ["Use completed run evidence.", "Show that exact committed contents, not the coarse count, disprove success."],
      "FAIL: reliable observation of the wrong row is a valid failed measurement."),
  ],
  qualify: [
    fixture("Q02-K1", "Looks written, not committed", "The required result is exactly ('a', 3). A candidate prints 'success' after inserting the row but before closing its connection. Apply Q01's verdict taxonomy to Q02's state evidence.", "First check the execution receipt; then ignore the candidate's success claim and use the verifier's read.", "FAIL",
      ["The subprocess exited 0 without timing out.", "The verifier's independent post-run query succeeded and returned no rows."],
      "The candidate printed 'success'.",
      ["Explain how the completed subprocess clears the scoring prerequisite.", "Explain why an independently observed empty result is FAIL, while a candidate's uncommitted view or stdout doesn't prove persistence."],
      "FAIL: the verifier successfully measured an empty table after completion. That is different from being unable to read it."),
    fixture("Q02-K2", "Timeout with a tempting partial trace", "The required result is exactly ('a', 3). A trial times out just after the child prints 'commit done'. Q02's contract requires a completed exit-0 run before grading the artifact. Decide what to publish and why.", "A text line cannot replace the run-completion gate.", "UNSCORED",
      ["The subprocess raised TimeoutExpired rather than returning a completed result.", "The runner recorded no completed process and did not run the verifier."],
      "The stdout fragment contains 'commit done'.",
      ["Identify that Q01's completed-run prerequisite failed.", "Separate partial output from a completed, verifiable result under the stated contract."],
      "UNSCORED: do not turn a timed-out trial into evidence for or against correctness. The partial trace is diagnostic only."),
  ],
  carryForward: "Keep the fresh, read-only verification boundary and the verdict split. Your next qualification will reuse both when it probes known-positive and known-negative controls.",
};

export const caissonPilots: Readonly<Record<"Q01" | "Q02", QualificationPilot>> = { Q01: q01, Q02: q02 };

