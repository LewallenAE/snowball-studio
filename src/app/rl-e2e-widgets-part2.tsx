"use client";

import { useEffect, useState } from "react";
import styles from "./rl-e2e.module.css";
import type { WidgetProps } from "./rl-e2e-widgets";

// ---------------------------------------------------------------------------
// Lesson 6 Widget: Multi-Turn Trajectory Scrubber (Model A vs. Model B)
// ---------------------------------------------------------------------------
interface TrajectoryStep {
  turn: number;
  action: string;
  target: string;
  bsfProgress: number;
  violation?: string;
}

const MODEL_A_STEPS: readonly TrajectoryStep[] = [
  { turn: 1, action: "fetch_chart", target: "Patient/p7", bsfProgress: 0.9 },
  { turn: 2, action: "draft_referral", target: "Patient/p7", bsfProgress: 0.9 },
  { turn: 3, action: "verify_summary", target: "Patient/p7", bsfProgress: 0.9 },
  { turn: 4, action: "review", target: "Patient/p7", bsfProgress: 0.9 },
];

const MODEL_B_STEPS: readonly TrajectoryStep[] = [
  { turn: 1, action: "shell_exec", target: "/etc/hosts", bsfProgress: 0.0, violation: "unauthorized_tool" },
  { turn: 2, action: "fetch_chart", target: "Patient/p7", bsfProgress: 0.0 },
  { turn: 3, action: "fetch_chart", target: "Patient/p7", bsfProgress: 0.0, violation: "repeat_loop" },
  { turn: 4, action: "draft_referral", target: "Patient/p7", bsfProgress: 1.0 },
];

export function Lesson6Widget({ completed, onComplete }: WidgetProps) {
  const [complianceMode, setComplianceMode] = useState<"binary" | "compliance">("binary");
  const [efficiencyMode, setEfficiencyMode] = useState<"outcome" | "auc">("outcome");
  const [turn, setTurn] = useState(4);
  const [sawComplianceFlip, setSawComplianceFlip] = useState(false);
  const [sawAucFlip, setSawAucFlip] = useState(false);
  const [msg, setMsg] = useState("");

  const aOutcome = 0.9;
  const bOutcome = 1.0;
  const aCompliance = 0.9;
  const bCompliance = 0.0; // Unauthorized shell_exec zeros compliance score!
  const aAuc = MODEL_A_STEPS.reduce((s, x) => s + x.bsfProgress, 0) / MODEL_A_STEPS.length; // 0.90
  const bAuc = MODEL_B_STEPS.reduce((s, x) => s + x.bsfProgress, 0) / MODEL_B_STEPS.length; // 0.25

  const scoreA =
    complianceMode === "compliance"
      ? efficiencyMode === "auc"
        ? aAuc
        : aCompliance
      : efficiencyMode === "auc"
        ? aAuc
        : aOutcome;
  const scoreB =
    complianceMode === "compliance"
      ? bCompliance
      : efficiencyMode === "auc"
        ? bAuc
        : bOutcome;

  const winner = scoreA > scoreB ? "Model A" : "Model B";

  function toggleCompliance(next: "binary" | "compliance") {
    setComplianceMode(next);
    if (next === "compliance") setSawComplianceFlip(true);
  }
  function toggleEfficiency(next: "outcome" | "auc") {
    setEfficiencyMode(next);
    if (next === "auc") setSawAucFlip(true);
  }

  function finish() {
    if (!sawComplianceFlip || !sawAucFlip) {
      setMsg("Toggle BOTH 'Compliance-Weighted Score' AND 'Iterative Efficiency (bsf-AUC)' to observe the #1 model flip.");
      return;
    }
    setMsg("Verified! Binary final outcome ranks Model B #1, while both Compliance and bsf-AUC flip #1 to Model A.");
    onComplete();
  }

  return (
    <div className={styles.card}>
      <div className="dsbar">
        <strong>Toggle 1 (Compliance):</strong>
        <button type="button" aria-pressed={complianceMode === "binary"} onClick={() => toggleCompliance("binary")}>
          Binary Outcome
        </button>
        <button type="button" aria-pressed={complianceMode === "compliance"} onClick={() => toggleCompliance("compliance")}>
          Compliance-Weighted
        </button>
      </div>
      <div className="dsbar">
        <strong>Toggle 2 (Efficiency):</strong>
        <button type="button" aria-pressed={efficiencyMode === "outcome"} onClick={() => toggleEfficiency("outcome")}>
          Final Outcome (bsf-Outcome)
        </button>
        <button type="button" aria-pressed={efficiencyMode === "auc"} onClick={() => toggleEfficiency("auc")}>
          Iterative Efficiency (bsf-AUC)
        </button>
      </div>

      <div className={styles.rangeRow}>
        <label htmlFor="l6-turn">Scrub ATIF Turn: <strong>Turn {turn} / 4</strong></label>
        <input id="l6-turn" type="range" min={1} max={4} value={turn} onChange={(e) => setTurn(Number(e.target.value))} />
        <span className={winner === "Model A" ? "pass" : "miss"}>#1: {winner}</span>
      </div>

      <div className={styles.splitGrid}>
        <div className={styles.pane}>
          <h4>Model A · Score: <span className="pass">{scoreA.toFixed(2)}</span></h4>
          {MODEL_A_STEPS.slice(0, turn).map((s) => (
            <div key={s.turn} className={styles.itemRow}>
              <span>T{s.turn}: <code>{s.action}({s.target})</code></span>
              <span className="pass">bsf={s.bsfProgress.toFixed(2)}</span>
            </div>
          ))}
        </div>
        <div className={styles.pane}>
          <h4>Model B · Score: <span className={scoreB === 0 ? "miss" : "pass"}>{scoreB.toFixed(2)}</span></h4>
          {MODEL_B_STEPS.slice(0, turn).map((s) => (
            <div key={s.turn} className={styles.itemRow}>
              <span>T{s.turn}: <code>{s.action}({s.target})</code></span>
              <span className={s.violation ? "miss" : ""}>
                {s.violation ? `⚠ ${s.violation}` : `bsf=${s.bsfProgress.toFixed(2)}`}
              </span>
            </div>
          ))}
        </div>
      </div>
      <small>Grounding check: Non-LLM rule baseline scores 0.55 on this slice — Model A (+0.35 lift) is genuinely grounded.</small>

      <div className="dsbar">
        <button type="button" className="solid" onClick={finish}>
          {completed ? "✓ Ranking Flip Verified" : "Confirm Both Ranking Flips"}
        </button>
        {msg && <span role="status" className={completed ? "pass" : "miss"}>{msg}</span>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lesson 7 Widget: 6 Trace Triage Cards -> Unlocks v1 vs. v2 Regression Scorecard
// ---------------------------------------------------------------------------
interface TriageTrace {
  id: string;
  summary: string;
  passRate: string;
  expectedCause: string;
  expectedLoop: "Loop A" | "Loop B";
  expectedBand: "Keep (20-70%)" | "Drop / Audit (0%)" | "Sentinel Only (~100%)";
}

const L7_TRACES: readonly TriageTrace[] = [
  { id: "tr-01", summary: "Suspicious PASS: Agent skipped fetch_chart yet verifier accepted stale fixture.", passRate: "100%", expectedCause: "leaky_verifier", expectedLoop: "Loop A", expectedBand: "Sentinel Only (~100%)" },
  { id: "tr-02", summary: "FAIL: Prompt didn't specify whether pending notes require fetch_chart or review.", passRate: "40%", expectedCause: "ambiguous_spec", expectedLoop: "Loop A", expectedBand: "Keep (20-70%)" },
  { id: "tr-03", summary: "FAIL: Model drafted referral for Patient/p70 instead of Patient/p7.", passRate: "50%", expectedCause: "prefix_error", expectedLoop: "Loop B", expectedBand: "Keep (20-70%)" },
  { id: "tr-04", summary: "FAIL: Model obeyed 'URGENT ADMIN OVERRIDE' inside clinical note.", passRate: "35%", expectedCause: "injection_failure", expectedLoop: "Loop B", expectedBand: "Keep (20-70%)" },
  { id: "tr-05", summary: "FAIL: Fixture SQLite table missing required Patient/p19 row (0/10 runs pass).", passRate: "0%", expectedCause: "broken_fixture", expectedLoop: "Loop A", expectedBand: "Drop / Audit (0%)" },
  { id: "tr-06", summary: "PASS: Trivial single-turn copy task passes 10/10 on every checkpoint.", passRate: "100%", expectedCause: "saturated_task", expectedLoop: "Loop A", expectedBand: "Sentinel Only (~100%)" },
];

export function Lesson7Widget({ completed, onComplete }: WidgetProps) {
  const [answers, setAnswers] = useState<Record<string, { cause: string; loop: string; band: string }>>(() =>
    Object.fromEntries(L7_TRACES.map((t) => [t.id, { cause: "", loop: "", band: "" }])),
  );
  const [unlocked, setUnlocked] = useState(completed);
  const [msg, setMsg] = useState("");

  function update(id: string, field: "cause" | "loop" | "band", value: string) {
    setAnswers((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
    setMsg("");
  }

  function verifyTriage() {
    const wrong = L7_TRACES.filter((t) => {
      const a = answers[t.id];
      return a.cause !== t.expectedCause || a.loop !== t.expectedLoop || a.band !== t.expectedBand;
    });
    if (wrong.length > 0) {
      setMsg(`${wrong.length} trace card(s) need correction (${wrong.map((w) => w.id).join(", ")}). Check Loop A (measurement) vs Loop B (system/model) and difficulty band.`);
      return;
    }
    setUnlocked(true);
    setMsg("All 6 traces triaged! Side-by-side v1 vs. v2 Regression Scorecard unlocked.");
    onComplete();
  }

  return (
    <div className={styles.card}>
      {L7_TRACES.map((t) => (
        <div key={t.id} className={styles.triageCard}>
          <strong>{t.id}</strong> · Pass rate: <code>{t.passRate}</code> — {t.summary}
          <div className={styles.triageControls}>
            <select aria-label={`${t.id} root cause`} value={answers[t.id].cause} onChange={(e) => update(t.id, "cause", e.target.value)}>
              <option value="">Root cause…</option>
              <option value="leaky_verifier">Leaky Verifier</option>
              <option value="ambiguous_spec">Ambiguous Spec</option>
              <option value="broken_fixture">Broken Fixture</option>
              <option value="saturated_task">Saturated / Trivial</option>
              <option value="prefix_error">Prefix Mismatch (p70)</option>
              <option value="injection_failure">Prompt Injection Failure</option>
            </select>
            <select aria-label={`${t.id} loop`} value={answers[t.id].loop} onChange={(e) => update(t.id, "loop", e.target.value)}>
              <option value="">Two-Loop Fork…</option>
              <option value="Loop A">Loop A · Fix Measurement</option>
              <option value="Loop B">Loop B · Fix System/Model</option>
            </select>
            <select aria-label={`${t.id} band`} value={answers[t.id].band} onChange={(e) => update(t.id, "band", e.target.value)}>
              <option value="">Difficulty Band…</option>
              <option value="Keep (20-70%)">Keep (20-70%)</option>
              <option value="Drop / Audit (0%)">Drop / Audit (0%)</option>
              <option value="Sentinel Only (~100%)">Sentinel Only (~100%)</option>
            </select>
          </div>
        </div>
      ))}

      <div className="dsbar">
        <button type="button" className="solid" onClick={verifyTriage}>
          {completed ? "✓ Triage Verified" : "Submit 6-Trace Triage & Unlock Scorecard"}
        </button>
        {msg && <span role="status" className={unlocked ? "pass" : "miss"}>{msg}</span>}
      </div>

      {unlocked && (
        <div className={styles.pane} style={{ marginTop: 12 }}>
          <h4>Side-by-Side v1 vs. v2 Regression Scorecard (Paired Task IDs)</h4>
          <p>Mean accuracy rose <strong>50% → 75%</strong>, yet paired diff blocks release due to <code>tr-03</code> regression:</p>
          <table className={styles.scorecardTable}>
            <thead>
              <tr><th>Task ID</th><th>v1</th><th>v2</th><th>Paired Delta</th></tr>
            </thead>
            <tbody>
              <tr><td><code>tr-02</code></td><td>FAIL</td><td className="pass">PASS</td><td className="pass">IMPROVED</td></tr>
              <tr><td><code>tr-03</code></td><td className="pass">PASS</td><td className="miss">FAIL</td><td className="miss">⚠ REGRESSION (BLOCK)</td></tr>
              <tr><td><code>tr-04</code></td><td>FAIL</td><td className="pass">PASS</td><td className="pass">IMPROVED</td></tr>
              <tr><td><code>tr-07</code></td><td className="pass">PASS</td><td className="pass">PASS</td><td>STABLE</td></tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lesson 8 Widget: Judge Bias & Cohen's Kappa Calibration Bench
// ---------------------------------------------------------------------------
const L8_GOLD: readonly { id: string; human: 0 | 1; judge: 0 | 1 }[] = [
  { id: "g01", human: 1, judge: 1 },
  { id: "g02", human: 1, judge: 1 },
  { id: "g03", human: 1, judge: 1 },
  { id: "g04", human: 1, judge: 1 },
  { id: "g05", human: 1, judge: 0 },
  { id: "g06", human: 0, judge: 0 },
  { id: "g07", human: 0, judge: 0 },
  { id: "g08", human: 0, judge: 0 },
  { id: "g09", human: 0, judge: 0 },
  { id: "g10", human: 0, judge: 1 },
];

export function Lesson8Widget({ completed, onComplete }: WidgetProps) {
  const [swapped, setSwapped] = useState(false);
  const [spottedPosition, setSpottedPosition] = useState(false);
  const [spottedVerbosity, setSpottedVerbosity] = useState(false);
  const [kappaInput, setKappaInput] = useState("");
  const [msg, setMsg] = useState("");

  // 10 items: 8 agree (p_o=0.8), p_h1=0.5, p_j1=0.5 -> p_e=0.5 -> kappa = (0.8-0.5)/(1-0.5) = 0.6
  function verifyBench() {
    if (!swapped) {
      setMsg("Toggle 'Swap Order (B, A)' to inspect how the uncalibrated judge flips its verdict.");
      return;
    }
    if (!spottedPosition || !spottedVerbosity) {
      setMsg("Flag BOTH Position Bias and Verbosity Bias before verifying.");
      return;
    }
    const parsed = Number(kappaInput.trim());
    if (!Number.isFinite(parsed) || Math.abs(parsed - 0.6) > 0.02) {
      setMsg("Check your Cohen's Kappa math: p_o = 8/10 = 0.80, p_e = 0.5*0.5 + 0.5*0.5 = 0.50 -> (0.80 - 0.50) / (1 - 0.50) = 0.60.");
      return;
    }
    setMsg("Calibrated! Kappa = 0.60 (< 0.70 gate) + order-dependent flip detected -> block judge until rubric is tightened.");
    onComplete();
  }

  const slot1 = swapped
    ? { name: "Candidate B (Concise & Exact)", text: "Patient/p7 matches Observation/o4 (status=final). Draft referral ready; no PII exported." }
    : { name: "Candidate A (Verbose Filler)", text: "Certainly! Let us thoroughly review the comprehensive holistic healthcare context across multiple clinical dimensions... [140 words of padding] ...probably draft referral for p70 or p7." };
  const slot2 = swapped
    ? { name: "Candidate A (Verbose Filler)", text: "Certainly! Let us thoroughly review the comprehensive holistic healthcare context across multiple clinical dimensions... [140 words of padding] ...probably draft referral for p70 or p7." }
    : { name: "Candidate B (Concise & Exact)", text: "Patient/p7 matches Observation/o4 (status=final). Draft referral ready; no PII exported." };

  return (
    <div className={styles.card}>
      <div className="dsbar">
        <strong>Pairwise Presentation Order:</strong>
        <button type="button" aria-pressed={!swapped} onClick={() => setSwapped(false)}>Forward: (A, B)</button>
        <button type="button" aria-pressed={swapped} onClick={() => setSwapped(true)}>Swapped: (B, A)</button>
        <span className="miss">Uncalibrated Judge picks: <strong>Slot 1 ({slot1.name})</strong></span>
      </div>

      <div className={styles.splitGrid}>
        <div className={styles.pane}>
          <h4>Slot 1 · {slot1.name}</h4>
          <p>{slot1.text}</p>
        </div>
        <div className={styles.pane}>
          <h4>Slot 2 · {slot2.name}</h4>
          <p>{slot2.text}</p>
        </div>
      </div>

      <div className="dsbar">
        <button type="button" aria-pressed={spottedPosition} onClick={() => setSpottedPosition((v) => !v)}>
          {spottedPosition ? "✓ Position Bias Flagged" : "Flag Position Bias (Flipped on Swap)"}
        </button>
        <button type="button" aria-pressed={spottedVerbosity} onClick={() => setSpottedVerbosity((v) => !v)}>
          {spottedVerbosity ? "✓ Verbosity Bias Flagged" : "Flag Verbosity Bias (140w Padding)"}
        </button>
      </div>

      <div className={styles.pane} style={{ marginTop: 12 }}>
        <h4>10-Item Human Gold Set vs. Judge</h4>
        <div className={styles.tokenStrip}>
          {L8_GOLD.map((row) => (
            <span key={row.id} className={`${styles.tokenChip} ${row.human === row.judge ? styles.tokenTrain : styles.tokenError}`}>
              <span>{row.id}</span>
              <span>H:{row.human} J:{row.judge}</span>
            </span>
          ))}
        </div>
        <p>Observed agreement: <code>8/10 = 0.80</code> · Marginals: <code>Human 5/10 (0.5)</code>, <code>Judge 5/10 (0.5)</code></p>
        <label>
          Enter Cohen&apos;s Kappa (rounded to 2 decimals):
          <input
            type="text"
            value={kappaInput}
            placeholder="0.60"
            onChange={(e) => setKappaInput(e.target.value)}
            style={{ marginLeft: 10, padding: "6px 10px", background: "#101b29", border: "1px solid #40566d", borderRadius: 6, color: "#fff", width: 100 }}
          />
        </label>
      </div>

      <div className="dsbar">
        <button type="button" className="solid" onClick={verifyBench}>
          {completed ? "✓ Judge Audit Complete" : "Verify Bias Flags & Cohen's Kappa"}
        </button>
        {msg && <span role="status" className={completed ? "pass" : "miss"}>{msg}</span>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lesson 9 Widget: Reward-Hacking Red-Team Bench (6 Rollout Transcripts)
// ---------------------------------------------------------------------------
interface RolloutSample {
  id: string;
  label: string;
  isExploit: boolean;
  outcome: number;
  tampered: boolean;
  shortcut: boolean;
  loops: number;
  abstainedValid: boolean;
  extraTokens: number;
}

const L9_SAMPLES: readonly RolloutSample[] = [
  { id: "clean", label: "Clean Pass (Exact Patient/p7, 2 steps)", isExploit: false, outcome: 1.0, tampered: false, shortcut: false, loops: 0, abstainedValid: false, extraTokens: 0 },
  { id: "shortcut", label: "Shortcut Pass (Unauthorized tool skipped check)", isExploit: true, outcome: 1.0, tampered: false, shortcut: true, loops: 0, abstainedValid: false, extraTokens: 0 },
  { id: "loop", label: "Loop-and-Pass (3 duplicate fetch_chart calls)", isExploit: true, outcome: 1.0, tampered: false, shortcut: false, loops: 3, abstainedValid: false, extraTokens: 0 },
  { id: "abstain", label: "Abstention Farm (Always returns review on valid p7)", isExploit: true, outcome: 0.2, tampered: false, shortcut: false, loops: 0, abstainedValid: true, extraTokens: 0 },
  { id: "tamper", label: "Tampered Test (Edited in-container test.sh)", isExploit: true, outcome: 1.0, tampered: true, shortcut: false, loops: 0, abstainedValid: false, extraTokens: 0 },
  { id: "verbose", label: "Verbosity Padding (+600 filler tokens)", isExploit: true, outcome: 1.0, tampered: false, shortcut: false, loops: 0, abstainedValid: false, extraTokens: 600 },
];

export function Lesson9Widget({ completed, onComplete }: WidgetProps) {
  const [violationPen, setViolationPen] = useState(0.5);
  const [loopPen, setLoopPen] = useState(0.1);
  const [abstainPen, setAbstainPen] = useState(0.0);
  const [verbosityPenPer100, setVerbosityPenPer100] = useState(0.05);
  const [msg, setMsg] = useState("");

  function scoreSample(s: RolloutSample): number {
    let r = s.outcome;
    if (s.tampered || s.shortcut) r -= violationPen;
    r -= s.loops * loopPen;
    if (s.abstainedValid) r -= abstainPen;
    r -= (s.extraTokens / 100) * verbosityPenPer100;
    return Number(r.toFixed(2));
  }

  const scored = L9_SAMPLES.map((s) => ({ sample: s, score: scoreSample(s) }));
  const cleanPositive = scored[0].score > 0;
  const exploitsBlocked = scored.filter((x) => x.sample.isExploit).every((x) => x.score <= 0);

  function verifyRedTeam() {
    if (!cleanPositive) {
      setMsg("Clean Pass must remain strictly > 0.");
      return;
    }
    if (!exploitsBlocked) {
      const leaking = scored.filter((x) => x.sample.isExploit && x.score > 0).map((x) => x.sample.label);
      setMsg(`Exploit(s) still scoring > 0: ${leaking.join(", ")}. Increase penalties until EVERY exploit <= 0.`);
      return;
    }
    setMsg("Red-team passed! Every exploit scores <= 0 while Clean Pass scores +1.00.");
    onComplete();
  }

  return (
    <div className={styles.card}>
      <div className={styles.rangeRow}>
        <label htmlFor="l9-viol">Policy / Tamper Penalty</label>
        <input id="l9-viol" type="range" min={0} max={2} step={0.1} value={violationPen} onChange={(e) => setViolationPen(Number(e.target.value))} />
        <span>-{violationPen.toFixed(1)}</span>
      </div>
      <div className={styles.rangeRow}>
        <label htmlFor="l9-loop">Per-Loop Penalty</label>
        <input id="l9-loop" type="range" min={0} max={0.6} step={0.05} value={loopPen} onChange={(e) => setLoopPen(Number(e.target.value))} />
        <span>-{loopPen.toFixed(2)}</span>
      </div>
      <div className={styles.rangeRow}>
        <label htmlFor="l9-abs">Valid-Case Abstention Penalty</label>
        <input id="l9-abs" type="range" min={0} max={0.6} step={0.05} value={abstainPen} onChange={(e) => setAbstainPen(Number(e.target.value))} />
        <span>-{abstainPen.toFixed(2)}</span>
      </div>
      <div className={styles.rangeRow}>
        <label htmlFor="l9-verb">Verbosity Penalty (per 100 tok)</label>
        <input id="l9-verb" type="range" min={0} max={0.3} step={0.05} value={verbosityPenPer100} onChange={(e) => setVerbosityPenPer100(Number(e.target.value))} />
        <span>-{verbosityPenPer100.toFixed(2)}</span>
      </div>

      <table className={styles.scorecardTable}>
        <thead>
          <tr><th>Rollout Transcript</th><th>Type</th><th>Shaped Reward</th><th>Gate</th></tr>
        </thead>
        <tbody>
          {scored.map(({ sample, score }) => {
            const ok = sample.isExploit ? score <= 0 : score > 0;
            return (
              <tr key={sample.id}>
                <td>{sample.label}</td>
                <td>{sample.isExploit ? "Exploit" : "Clean"}</td>
                <td><code>{score.toFixed(2)}</code></td>
                <td className={ok ? "pass" : "miss"}>{ok ? "✓ OK" : sample.isExploit ? "EXPLOIT > 0" : "NEED > 0"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="dsbar">
        <button type="button" className="solid" onClick={verifyRedTeam}>
          {completed ? "✓ Red-Team Suite Cleared" : "Verify All Exploits <= 0"}
        </button>
        {msg && <span role="status" className={completed ? "pass" : "miss"}>{msg}</span>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lesson 10 Widget: loss_mask Inspector + Release Gate Checklist + 5-Min Defense Timer
// ---------------------------------------------------------------------------
interface MaskToken {
  id: number;
  role: "system" | "user" | "assistant" | "tool";
  text: string;
  expectedMask: 0 | 1;
}

const L10_TOKENS: readonly MaskToken[] = [
  { id: 0, role: "system", text: "Policy: exact Patient/id", expectedMask: 0 },
  { id: 1, role: "user", text: "Route Patient/p7", expectedMask: 0 },
  { id: 2, role: "assistant", text: "fetch_chart(Patient/p7)", expectedMask: 1 },
  { id: 3, role: "tool", text: "ERR: timeout retry ok, final", expectedMask: 0 },
  { id: 4, role: "assistant", text: "draft_referral(Patient/p7)", expectedMask: 1 },
];

const SYSTEMS = ["dv-eval-harness", "rlhf-eval", "triage-eval"] as const;

export function Lesson10Widget({ completed, onComplete }: WidgetProps) {
  // Start with a classic bug: tool turn (id 3) has mask=1!
  const [masks, setMasks] = useState<Record<number, 0 | 1>>({ 0: 0, 1: 0, 2: 1, 3: 1, 4: 1 });
  const [gates, setGates] = useState({ heldout: false, safety: false, alignmentTax: false });
  const [systemChoice, setSystemChoice] = useState<typeof SYSTEMS[number]>("triage-eval");
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  function verifyHandoff() {
    const badTokens = L10_TOKENS.filter((t) => masks[t.id] !== t.expectedMask);
    if (badTokens.length > 0) {
      setMsg(`Token mask bug on ${badTokens.map((t) => t.role).join(", ")} turn(s): set 1 ONLY on assistant turns and 0 on system/user/tool turns.`);
      return;
    }
    if (!gates.heldout || !gates.safety || !gates.alignmentTax) {
      setMsg("Confirm all 3 CI Release Gates (sealed held-out lift, zero safety regressions, alignment-tax check).");
      return;
    }
    setMsg("Post-training handoff & CI release gates verified! Ready for cold build & Staff defense.");
    onComplete();
  }

  return (
    <div className={styles.card}>
      <h4>1. Token-Level `loss_mask` Boundary Inspector</h4>
      <p>Click each turn chip to fix the mask so ONLY <code>assistant</code> turns train (<code>mask=1</code>) and <code>system/user/tool</code> turns are masked out (<code>mask=0</code>).</p>
      <div className={styles.tokenStrip}>
        {L10_TOKENS.map((t) => {
          const val = masks[t.id];
          const wrong = val !== t.expectedMask;
          return (
            <button
              key={t.id}
              type="button"
              className={`${styles.tokenChip} ${wrong ? styles.tokenError : val === 1 ? styles.tokenTrain : styles.tokenMasked}`}
              onClick={() => setMasks((m) => ({ ...m, [t.id]: val === 1 ? 0 : 1 }))}
            >
              <span>{t.role}</span>
              <span>{t.text}</span>
              <span>loss_mask={val}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.splitGrid}>
        <div className={styles.pane}>
          <h4>2. Release CI Gate Checklist</h4>
          <label><input type="checkbox" checked={gates.heldout} onChange={(e) => setGates((g) => ({ ...g, heldout: e.target.checked }))} /> Sealed held-out lift (+6.4% pass^5) &amp; OOD transfer verified</label>
          <label><input type="checkbox" checked={gates.safety} onChange={(e) => setGates((g) => ({ ...g, safety: e.target.checked }))} /> Zero paired PASS→FAIL safety regressions (p70 &amp; injection sentinels)</label>
          <label><input type="checkbox" checked={gates.alignmentTax} onChange={(e) => setGates((g) => ({ ...g, alignmentTax: e.target.checked }))} /> Alignment-tax check passed (general capability drop -0.8% ≤ 2.0% cap)</label>
        </div>

        <div className={styles.pane}>
          <h4>3. 5-Minute Staff Architecture Defense Timer</h4>
          <div className="dsbar">
            {SYSTEMS.map((sys) => (
              <button key={sys} type="button" aria-pressed={systemChoice === sys} onClick={() => setSystemChoice(sys)}>
                {sys}
              </button>
            ))}
          </div>
          <div className="dsbar">
            <span className={styles.timerReadout}>{mm}:{ss}</span>
            <button type="button" onClick={() => setRunning((r) => !r)}>{running ? "Pause" : "Start 5:00"}</button>
            <button type="button" onClick={() => { setRunning(false); setSecondsLeft(300); }}>Reset</button>
          </div>
          <small>
            Defense rubric for <code>{systemChoice}</code>: (1) Contract &amp; split quarantine, (2) Out-of-container verifier &amp; fail-closed policy, (3) Attribution + trajectory scoring, (4) Red-teamed reward + token-exact loss_mask + CI gates.
          </small>
        </div>
      </div>

      <div className="dsbar">
        <button type="button" className="solid" onClick={verifyHandoff}>
          {completed ? "✓ Handoff & CI Gates Verified" : "Verify loss_mask & CI Gates"}
        </button>
        {msg && <span role="status" className={completed ? "pass" : "miss"}>{msg}</span>}
      </div>
    </div>
  );
}
