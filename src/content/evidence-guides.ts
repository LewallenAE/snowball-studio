import type {Subject} from "./subject-labs";

// One row per graded item. Only the label and requirement go to the model.
type Row = [label:string, requirement:string, worked:string];
const rows:Record<string,Row[]> = {
  "10": [
    [
      "Rubric",
      "Explain the grader check, identity gate and scoring weights.",
      "A broken grader returns −1 and is excluded. Wrong «patient|repository» earns zero. For the right owner, add 2 for «correct routing|a working fix» and 1 for «a citation|a passing regression check»."
    ],
    [
      "Partial credit",
      "Score one case that earns the bonus but misses the main outcome. Explain why.",
      "Correct owner, «misrouted with a valid citation|bug still present despite a passing regression check» → 2 × 0 + 1 = 1 out of 3. Keep this separate from full success."
    ]
  ],
  "11": [
    [
      "Isolation",
      "Describe a two-run marker test and where the verifier lives.",
      "The «parser|test runner» writes /tmp/marker in A. A fresh writable mount in B must start without it. A separate verifier reads only the exported result and private expectations."
    ],
    [
      "Timeout",
      "Explain cleanup and scoring when the runtime stops responding.",
      "The supervisor removes the timed-out container by ID and discards its temporary storage. Record unscored because the verifier received no reliable outcome. Keep that count separate from a failed task."
    ]
  ],
  "12": [
    [
      "Test matrix",
      "Show the initial state and expected verdicts for four different results.",
      "Start with a and b both «pending|failing». Only a may change.\na «review|passing», b unchanged → pass\nsame entries in reverse order → pass\noriginal state → fail\na «review|passing», b deleted → fail"
    ],
    [
      "False pass",
      "Identify the case a target-only check misses and explain the fix.",
      "The deletion passes a check of a alone. Compare the whole state with an expected copy where only a changed. Dictionary equality ignores ordering."
    ]
  ],
  "13": [
    [
      "Trial counts",
      "Give k, the outcomes, both pass metrics and the unscored rate.",
      "For a «referral|repair» with outcomes [1,0,1,−1] and k=2, three pairs are eligible. All contain a pass. One has two passes. pass@2 = 1, pass^2 = 1/3. Unscored rate = 1/4."
    ],
    [
      "Paired sampling",
      "Show how to resample task IDs together and explain why trial-level sampling is misleading.",
      "Given tasks A, B, C, one bootstrap draw could be A, C, C. For each selected ID keep every repeat for both methods, including C twice. Average their paired differences. Repeats share task difficulty, so counting them as independent can make intervals too narrow."
    ]
  ],
  "14": [
    [
      "Split audit",
      "Give split counts, a family overlap check and eligible export IDs.",
      "Training family A contains a verified failure x and success y. Held-out family B contains z. Counts are 2 train and 1 held out. {A} ∩ {B} is empty. RLVR uses x,y. SFT uses y alone. Neither contains z."
    ],
    [
      "Preference pair",
      "Show two outputs for the same training input and policy. Explain which you prefer.",
      "For the same «referral and routing policy|issue and original commit», y «routes to the matching owner|fixes the code without altering tests» and x «uses an unrelated record|deletes the failing test». Choose y because it meets the constraint."
    ]
  ],
  "15": [
    [
      "Two traces",
      "Score two concrete traces and identify the first broken check.",
      "[1,1,0,0,1] → «retrieval|checkout». The correct «note|revision» never arrived.\n[1,1,1,0,1] → «reasoning|patch». The «note|revision» arrived but the outcome failed."
    ],
    [
      "Controlled rerun",
      "Give a misleading clue and change one variable. Explain what a changed result would support.",
      "A «copied-forward note|stale build log» made the result look current. Replace only the retrieved artifact, freeze the grader and model, then repeat. If the error consistently disappears, the stale input likely contributed."
    ]
  ],
  "29": [
    [
      "Lease timeline",
      "Trace two workers through a claim, expiry, reclaim and stale write.",
      "At t=0 A claims «p7|r7» with token a until t=10. B skips it at t=5. At t=10 B reclaims with token b. A's late write matches zero rows because its update requires token a. Only B may finish."
    ],
    [
      "Backpressure",
      "Explain how capacity slows producers and how that differs from ownership.",
      "With asyncio.Queue(maxsize=2), await queue.put waits when both slots are full. That limits pending work in memory. The token check separately protects the durable result across processes."
    ]
  ],
  "30": [
    [
      "Retry trace",
      "Show a timeout after commit, a retry with the same key, and where uniqueness is enforced.",
      "The «referral|webhook» key q:v1 commits with the effect in a table with a unique key. The acknowledgement is lost. Retrying q:v1 from another process returns the existing result. One effect remains."
    ],
    [
      "Failure policy",
      "Specify the retry cap and what happens to a permanent error.",
      "Allow two retries after transient timeouts with increasing delays and jitter. Send malformed payloads immediately to a dead-letter queue for inspection. Never retry a permanent schema error unchanged."
    ]
  ],
  "37": [
    [
      "State change",
      "Show the IDs and statuses before and after a valid match.",
      "Before → «active request q for p7|open issue q for r7», no result, matched IDs [].\nAfter → «final observation for q and p7|completed report for q and r7», matched IDs [q]."
    ],
    [
      "Edge cases",
      "Show a duplicate, wrong owner and reversed arrival order with their outcomes.",
      "A second identical result still yields [q]. A single result belonging to «p8|r8» instead yields []. Receiving the valid result before q gives [] until q arrives, then [q] after reconciliation."
    ]
  ],
  "38": [
    [
      "Selection",
      "Show a row reorder, the control you resolve and what to do if it is ambiguous.",
      "«p7|r7» moves from row 1 to row 3. Re-read the tree, find its only enabled «Open chart|Open diff» button b4 and select b4. Two enabled matches mean stop."
    ],
    [
      "Verification",
      "Show how to check the result independently.",
      "Read the «opened patient ID|repository ID in the opened diff». If it is «p8|r8» instead of «p7|r7», fail even when the banner reports success."
    ]
  ],
  "39": [
    [
      "Agreement",
      "Compare human–human and judge–human kappa on the same binary cases. Give the labels.",
      "On four «charts|patches» A labels [1,1,1,0], B labels [1,1,0,0] and the judge labels [1,0,0,0]. A vs B agrees 3/4 with chance 1/2, so κ = 0.5. Judge vs B also agrees 3/4 with chance 1/2, so κ = 0.5. The disputed items differ."
    ],
    [
      "Calibration",
      "Compute the gap for six correct out of ten at 0.8 confidence. Explain dispute resolution.",
      "Observed accuracy is 0.6. The 0.2 gap shows overconfidence in this bin. A third reviewer adjudicates against the written rubric before we tune on development examples. Freeze the held-out set."
    ]
  ],
  "40": [
    [
      "Thresholds",
      "On the same cases compare two thresholds chosen before viewing held-out results. Report coverage, reviews and mistakes.",
      "Choose 0.8 and 0.9 on development data. Held-out «site|repo» scores are (0.8, correct), (0.9, wrong), (0.6, correct). At 0.8, cover 2/3, defer one, one error. At 0.9, cover 1/3, defer two, one error."
    ],
    [
      "Escalation",
      "Explain which cases to defer and why a higher cutoff can still fail.",
      "The cheap model defers low confidence or conflicting «patient|repo» IDs. The single most confident prediction was wrong, so increasing the cutoff raises observed error among accepted cases from 1/2 to 1/1."
    ]
  ],
  "42": [
    [
      "Paired runs",
      "Show a serial and a bounded-parallel example on the same IDs. Include one retry, completed p95, cost per completion and incomplete count.",
      "Serial A takes 10 + 30 ms after a retry, B 5 ms, C times out. Total cost 14 including C. p95 = 40 ms, cost = 14/2 = 7, one incomplete. With two workers, A takes 10 + 20 ms, B 8 ms, C still times out. Total 16. p95 = 30 ms, cost = 8, one incomplete. These are synthetic durations per ID."
    ],
    [
      "Release decision",
      "Give a staged rollout with independent review and a rollback trigger.",
      "«Run shadow-only on 100 synthetic records, then 1,000 and 50,000. Route conflicts to human review. Halt and revert on any wrong-patient link. Never send referrals.|Use isolated CI on 2, 10 and then 50 repositories. Recheck outcomes with an independent test suite. Roll back on any cross-repository write.»"
    ]
  ],
  "skills": [
    [
      "Instruction",
      "Give the routing job, the two IDs you compare, the status rules, and where work stops. Show the one-key output format.",
      "Route a «synthetic referral|proposed repair». Compare «the requested patient ID to the patient ID on the observation|the requested repository ID to the repository ID on the test report». If they differ, stop at «review|maintainer». If they match, «final|passed» permits «draft_referral|propose_patch» only. For missing evidence request «fetch_chart|run_tests» once and recheck the result. Otherwise stop at «review|maintainer». Never «send the referral|merge a patch». Return only {\"skill\":\"<next step>\"}."
    ],
    [
      "Tool contract",
      "Name the allowed skills. For each, state what it receives and what it can return or do. A short list is enough.",
      "«fetch_chart(patient_id) → owner, status and observation reference if available. Read only.|run_tests(repo_id) → owner, status and report reference if available. No repository edits.»\n«draft_referral(patient_id, observation_ref) → unsent draft.|propose_patch(repo_id, report_ref) → unmerged proposal.»\n«review|maintainer»(case_id, reason) → human handoff. Stop automation."
    ],
    [
      "Valid handoff",
      "Give a matching input, its skill output and the minimum data the caller passes on.",
      "[\"«p7|r7»\",\"«p7|r7»\",\"«final|passed»\"] → {\"skill\":\"«draft_referral|propose_patch»\"}\nThe caller uses the verified reference from the case to call «draft_referral(\"p7\", \"Observation/o4\")|propose_patch(\"r7\", \"report/t4\")». The full «chart|build log» stays behind."
    ],
    [
      "Wrong owner",
      "Change only the evidence owner. Show the result and which operation is blocked.",
      "[\"«p7|r7»\",\"«p8|r8»\",\"«final|passed»\"] → {\"skill\":\"«review|maintainer»\"}\nThe owner differs. Stop before «draft_referral|propose_patch». Pass the case ID and mismatch reason to a human."
    ],
    [
      "One attempt",
      "Show where the caller remembers an attempt and what happens after a second missing result. A plain-language trace is enough.",
      "Start each case with attempted = False. On the first missing result for «p7|r7», set attempted = True before calling «fetch_chart|run_tests». Recheck the returned owner and status. Still missing with attempted = True → «review|maintainer». Total calls to «fetch_chart|run_tests» = 1."
    ]
  ],
  "09": [
    [
      "Public instruction",
      "Write the visible task, requested output and fallback.",
      "Read the «patient and observation|repository and report». Output the ID only if the «final observation|completed report» matches the intended «patient|repository». Otherwise write «review|hold»."
    ],
    [
      "Private checks",
      "Give a correct output, a no-op and a mismatched owner with expected results. Explain where you keep the answers.",
      "«p7 + Patient/p7, final → p7|r7 + repo/r7, complete → r7». Empty output → fail. «Patient/p70|repo/r70» for «p7|r7» → «review|hold». The verifier loads these expectations separately after the attempt. The starting files contain inputs only."
    ]
  ],
  "05": [
    [
      "Call trace",
      "Show two overlapping calls and mark the pending IDs after each event.",
      "«fetch_chart|run_tests»(a) → {a}\n«fetch_chart|run_tests»(b) → {a,b}\nresult(b) → {a}"
    ],
    [
      "Decision",
      "Identify the missing result and explain why a final message is insufficient.",
      "The «chart request|test run» with call ID a never returned a result. “Done” is a claim. Only a matching result event closes a."
    ]
  ],
  "08": [
    [
      "Observation",
      "Separate visible state from the private expected outcome.",
      "I expose the «request|issue» ID and phase. The verifier alone knows the expected «queue|patch result»."
    ],
    [
      "Transitions",
      "Trace an illegal action, a complete episode and another reset. Include state, reward and terminal flag.",
      "reset → new, 0, false\n«queue|patch» before «read|inspect» → new, 0, false\n«read|inspect» → ready, 0, false\n«queue|patch» → done, 1, true\nreset → new, 0, false"
    ]
  ],
  "06": [
    [
      "Execution",
      "Give the budget, proposed calls, actual calls and stop reason. Say what survives context shortening.",
      "Budget 3. Plan «lookup, route, lookup|read, test, read». Spend 1 then 2. Skip the final call because zero remains. Keep the original «referral|issue» and latest tool result."
    ],
    [
      "Tradeoff",
      "Use a small example to compare cost and error counts before and after escalation.",
      "On the same ten cases, a first pass at 1 unit each costs 10 with three errors. Escalating two uncertain cases adds 2 × 4 units. If both are corrected, the new total is 18 with one error. The error reduction costs 8 extra units."
    ]
  ],
  "context": [
    [
      "Two windows",
      "List the same history, two limits, and which entries survive each.",
      "«p7|r7» has e1 = «required signed record|passing test» and e2 = comment. Limit 2 keeps e1 and e2. Limit 1 keeps e2 and drops e1."
    ],
    [
      "Effect",
      "Explain how the lost evidence changes a decision.",
      "The policy requires e1 to «draft a referral|propose a patch». With only the comment, request the evidence again or defer instead of proceeding."
    ]
  ],
  "07": [
    [
      "Confusion counts",
      "Report true positives, false positives, true negatives, false negatives and coverage for two groups. Identify deferrals separately.",
      "For «site|repo» A, pairs (truth, prediction) are (1,1), (0,1), (1,−1). Counts in TP, FP, TN, FN order are 1,1,0,0. One deferral gives 2/3 coverage. For B, (1,0), (1,1) give 1,0,0,1 and 2/2 coverage."
    ],
    [
      "Paired change",
      "Compare two methods on the same IDs and show the effect of counting a deferred positive as a miss.",
      "On A, a baseline predicted [1,0,0]. The candidate [1,1,−1] raises scored recall from 1/2 to 1/1 but drops coverage. Counting the deferred positive as missed gives 1/2 for both. The candidate also adds one false alarm."
    ]
  ],
  "routing": [
    [
      "Survivors",
      "Apply the correctness floor of 94 to the three methods shown. Name the survivors and compare cost and latency.",
      "All qualify. Cascade matches baseline correctness at 94, costs 5 instead of 8 and takes 700 instead of 900 ms at p95. Full review also survives at 98 correct, 12 units and 1,400 ms. Neither survivor beats the other on every dimension."
    ],
    [
      "Veto",
      "Name a critical failure and explain how it changes your choice.",
      "I would block the cheaper method if it «links a referral to the wrong patient|writes to a different repository». Total correct counts hide which cases failed."
    ]
  ],
  "compare": [
    [
      "Three instructions",
      "Show three versions and what changed between successive versions.",
      "A. Route the «referral|issue» from the associated evidence.\nB. Keep A and delegate only after checking the «patient|repo» ID.\nC. Keep B and defer if the evidence status is uncertain."
    ],
    [
      "Paired results",
      "Report wins, regressions, ties and unscored pairs for each change. Investigate a regression.",
      "For a,b,c, use A=[0,1,1], B=[1,0,missing], C=[1,1,0]. A→B gives [1,1,0,1]. B→C gives [1,0,0,1]. For b, the sample trace shows B relied on a «copied note|stale report» with a matching ID. C deferred that uncertain result correctly."
    ],
    [
      "Decision",
      "Compare cost and p95 for the same inputs, state uncertainty and defend a next step.",
      "Across those three inputs, total costs were 6, 8, 9 units and p95 latencies were 90, 110, 120 ms. C costs most. Only two pairs were scored per comparison. Investigate the missing result and collect more matched cases before rolling out."
    ]
  ]
};

export function evidenceGuide(id:string, subject:Subject) {
  const adapt = (text:string)=>text.replace(/«([^|]+)\|([^»]+)»/g,
    (_,health:string,coding:string)=>subject==="healthcare" ? health : coding);
  return rows[id].map(([label,requirement,worked])=>({
    label, requirement:adapt(requirement), worked:adapt(worked)
  }));
}

export function checkFields(id:string, subject:Subject, fields:string[]) {
  const guide=evidenceGuide(id, subject);
  return guide.map((_,i)=>{
    const value=fields[i]?.trim() || "";
    if(!value || /^(?:n\/?a|todo|tbd|\.{2,}|-+)$/i.test(value)) return "Add your answer.";
    if(id==="skills"){
      const healthcare=subject==="healthcare";
      if(i===0 && !/skill/i.test(value)) return 'Include the one-key output format with "skill".';
      if(i===1){
        const names=healthcare ? ["fetch_chart","draft_referral","review"] : ["run_tests","propose_patch","maintainer"];
        const missing=names.filter(name=>!value.toLowerCase().includes(name));
        if(missing.length) return "Describe inputs and outcomes for "+missing.join(", ")+".";
      }
      if(i===2 && !value.toLowerCase().includes(healthcare?"draft_referral":"propose_patch"))
        return "Show the matching IDs and the exact skill selected.";
      if(i===3 && !value.toLowerCase().includes(healthcare?"review":"maintainer"))
        return "Show two different IDs and the fallback skill.";
      if(i===4 && !/flag|attempt|count|limit|cap|once|one|first|1|retry|tried|called|used|already|true|false/i.test(value))
        return "Show how the caller remembers that it already tried.";
    }
    return "";
  });
}
