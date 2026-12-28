import type {Subject} from "./subject-labs";

export const interviewers = ["CTO", "VP of Engineering", "Tech Lead"] as const;
export type Interviewer = typeof interviewers[number];
type Interview = {
  focus: string;
  questions: Record<Interviewer, [prompt: string, guide: string][]>;
};

// Each pair is a practice question and its answer guide. Inline alternatives
// use «healthcare|coding» where the workflow changes with the subject.
const interviews:Record<string,Interview> = {
  "10": {
    focus: "Explain why a «well-cited referral|passing regression check» can earn partial credit while the underlying task remains incomplete.",
    questions: {
      "CTO": [
        ["Why gate the score on «patient|repository» identity before assigning points?","Quality elsewhere cannot compensate for acting on the wrong «patient|repository»."],
        ["What behavior might a badly weighted bonus encourage?","An agent could optimize «citations|easy regression checks» while ignoring the primary outcome."],
        ["How would you justify two points for the outcome and one for supporting evidence?","Relate weights to task priorities and test rankings under alternative weights."],
        ["Would you use the same reward for training and approval?","Dense feedback can guide learning. Approval still needs explicit mandatory conditions."],
        ["When is a learned judge worth adding to deterministic checks?","Use it for ambiguous quality dimensions validated against independent reviewers."]
      ],
      "VP of Engineering": [
        ["Average reward rose but fewer «referrals reached the right queue|patches fixed the bug». What would you investigate?","Compare component scores with verified completions and undesirable side effects."],
        ["What would you do if two teams disagree on the bonus rule?","Adjudicate borderline examples, version the rubric and rescore a common set."],
        ["How would you report grader outages to leadership?","Publish unscored volume and affected slices beside measured performance."],
        ["How do you change a scoring rule without losing historical comparisons?","Regrade retained outputs under both versions and explain the shift."],
        ["Which examples would you audit for reward gaming first?","Inspect high-scoring failures and repeated bonus-only outcomes."]
      ],
      "Tech Lead": [
        ["What score does a broken grader return here?","Minus one is the unscored sentinel. Exclude it from reward averages."],
        ["What happens when both quality flags are true for the wrong owner?","The owner gate returns zero before evaluating either flag."],
        ["How much credit does «a valid citation with bad routing|a passing regression with the bug intact» earn?","One point if ownership and grader checks pass."],
        ["How would you test independence of the two components?","Enumerate all four flag combinations for a valid owner and expect 0, 1, 2 and 3."],
        ["Why check grader health before checking identity?","An unreliable grader cannot establish a trustworthy zero."]
      ]
    }
  },
  "11": {
    focus: "Explain the difference between constructing Docker arguments for a «chart parser|patch runner» and verifying actual runtime isolation.",
    questions: {
      "CTO": [
        ["Why give every «chart parser|patch test» run a fresh sandbox?","Prior outputs cannot silently satisfy the next task."],
        ["What does disabling networking cost us?","Remote dependencies stop working. Prepare pinned local fixtures before the run."],
        ["When would you require stronger isolation than this example provides?","Consider workload trust, shared infrastructure and consequences of boundary failure."],
        ["Why keep the verifier outside the worker’s writable area?","The worker must not alter the checks or expected results."],
        ["How do you balance deterministic builds with prompt dependency updates?","Pin versions, rebuild deliberately and compare reference runs before promotion."]
      ],
      "VP of Engineering": [
        ["Which sandbox failures should affect reported model quality?","Separate setup and infrastructure errors from valid task failures."],
        ["How would you set memory limits for a new «parser|test suite»?","Profile representative and high-load fixtures, then set measured headroom."],
        ["How would you respond to a run that leaves files behind?","Quarantine the worker, remove leftovers and replay affected cases from clean state."],
        ["What would you measure before reusing warm containers?","Compare startup savings against residual state, reset failures and run variance."],
        ["How would you prove isolation to a skeptical platform team?","Show negative access checks, resource enforcement and repeatable clean-run evidence."]
      ],
      "Tech Lead": [
        ["Why does the command use an argument list?","Each flag remains a distinct argument without shell interpolation."],
        ["What should happen at 63, 64, 512 and 513 MiB?","Accept the two inclusive boundaries and reject both outside values."],
        ["Where can the «parser|test runner» write with a read-only root?","The drill provides a small writable temporary mount at /tmp."],
        ["Why is automatic removal insufficient for a stuck process?","Removal follows exit. A supervisor must enforce the deadline and cleanup."],
        ["How would you test for stale state across two runs?","Create a marker in run A and verify its absence before run B starts."]
      ]
    }
  },
  "12": {
    focus: "Use a «record update|test repair» to show how a verifier can reject harmful changes while accepting different valid implementations.",
    questions: {
      "CTO": [
        ["Would you rather miss an «unrelated chart edit|unrelated test deletion» or reject a valid change, and why?","Compare the cost of accepting damage with the cost of rejecting valid work."],
        ["Why verify the end state rather than match the reference patch?","Different implementations can produce exactly the same permitted effect."],
        ["When is whole-state equality too restrictive?","Exclude explicitly permitted volatile fields while preserving every protected invariant."],
        ["How would you define the smallest acceptable change?","Name the target, its required transition and which neighbors must stay unchanged."],
        ["What would convince you the verifier resists shortcuts?","Show it rejects no-ops and collateral edits while accepting independent valid alternatives."]
      ],
      "VP of Engineering": [
        ["How would you estimate the false-rejection rate?","Independently review a representative sample of rejected attempts."],
        ["How would you handle a disputed «record correction|patch»?","Replay the initial state and compare the observed difference with the written contract."],
        ["What quality gate should apply to a verifier change?","Require known valid, invalid and alternative-valid cases to retain intended verdicts."],
        ["How do you keep a growing regression suite affordable?","Run fast invariant checks early and prioritize slow cases by risk and change impact."],
        ["What would you investigate if failures spike after a schema change?","Separate substantive edits from harmless representation changes."]
      ],
      "Tech Lead": [
        ["Why copy the initial dictionary before editing the target?","Preserve the original for comparison and avoid mutating the fixture."],
        ["Why does reversing key order still pass?","Dictionary equality compares key-value mappings independent of insertion order."],
        ["How could an update to «p7|r7» pass every target check but still damage «p8|r8»?","Update the target correctly and delete an unrelated «record|test»."],
        ["Why reject an already-complete starting state?","It makes doing nothing indistinguishable from a successful transition."],
        ["How would nested mutable values affect the copy strategy?","A shallow copy shares nested objects. Snapshot or copy the relevant nested state."]
      ]
    }
  },
  "13": {
    focus: "Explain how repeated attempts on one «referral|repair» answer a different question from reliable performance across many cases.",
    questions: {
      "CTO": [
        ["Which metric matters when a user sees only the first attempt?","Report single-attempt performance. Extra retries matter only if available in the workflow."],
        ["When does pass@k overstate what users experience?","Finding one success assumes a way to recognize and select it."],
        ["Why might a «referral agent|repair agent» with high pass@k be unsafe to automate?","Occasional successes can coexist with frequent failures. Examine consistency and severe mistakes."],
        ["How would you choose k with a fixed latency budget?","Measure marginal success against extra calls and actual end-to-end delay."],
        ["Would you spend the next hundred runs on new tasks or repeats?","Decide whether uncertainty comes primarily from case diversity or within-case variability."]
      ],
      "VP of Engineering": [
        ["How would you explain overlapping confidence intervals to a VP?","Estimate the paired difference directly. Overlap alone does not settle the comparison."],
        ["Why report infrastructure failures beside success rates?","Selective timeouts can remove difficult cases and inflate the scored estimate."],
        ["How would you compare agents with unequal retry budgets?","Match attempt budgets or show performance against equal spend."],
        ["What would you conclude from ten successes on one «chart|issue»?","It supports repeatability on that case. Broader claims need independent tasks."],
        ["How would you avoid chasing a noisy weekly leaderboard?","Predefine meaningful effect sizes and confirm improvements on fresh held-out cases."]
      ],
      "Tech Lead": [
        ["With two passes and one failure, what are pass@2 and pass^2 for this «referral|repair»?","All three pairs contain a pass. Only one pair passes twice, giving 1 and 1/3."],
        ["Why count combinations of failures for pass@k?","The complement of any success is selecting an entirely failed subset."],
        ["With two passes and one failure, how does one extra unscored run affect the estimates?","With two passes and one failure already scored, pass@2 and pass^2 stay unchanged. One of four attempts is unscored."],
        ["What happens when k exceeds the scored sample size?","No subset of that size exists. The drill returns an empty list."],
        ["How would you bootstrap a paired model comparison?","Resample task IDs together, retaining each task’s repeats for both models, then recompute differences."]
      ]
    }
  },
  "14": {
    focus: "Walk through the decision to export a «synthetic referral trace|repository repair trace» for learning and explain how you protect the benchmark.",
    questions: {
      "CTO": [
        ["Why can a verified failure be useful in training?","A zero reward supplies negative feedback while a failed trajectory makes a poor demonstration."],
        ["Why split by «patient|repository» family before sampling rows?","Related traces can disclose held-out answers and inflate apparent generalization."],
        ["When would you reject a high-scoring demonstration?","Reject leaked, unreviewed or wrong-owner traces even if the numeric reward is high."],
        ["What makes two outputs a defensible preference pair?","Hold input and policy constant and explain which observable requirement one satisfies better."],
        ["How would you tell whether adding more examples is helping?","Compare a frozen baseline and candidate on untouched families and hard slices."]
      ],
      "VP of Engineering": [
        ["How would you track the source of an exported trace?","Record opaque run ID, source version, reviewer status, split and verifier version."],
        ["What would you do if a held-out family appeared in yesterday’s export?","Quarantine the export, trace downstream use and rebuild a clean evaluation set."],
        ["How would you avoid a dataset dominated by one «site|project»?","Inspect family counts and sample or weight according to intended use."],
        ["Which review would you require before sharing an example externally?","Verify authorization and provenance, prefer synthetic data and remove sensitive fields."],
        ["How would you report how much data survived filtering?","Reconcile input counts against exclusions, duplicates, train and held-out totals."]
      ],
      "Tech Lead": [
        ["Why filter invalid rows before deduplication?","An unreviewed duplicate must not hide a later verified run."],
        ["Where should reviewed rewards zero and one go in this drill?","Both qualify for RLVR. Only the verified success qualifies for SFT."],
        ["What happens to a run with reward minus one?","Exclude the grader error from both training exports and audit it separately."],
        ["How would you detect «patients|repository families» represented in both training and evaluation?","Intersect family IDs across splits and inspect near-duplicate content."],
        ["What if two reviewed records share an ID but disagree on reward?","The drill keeps the first eligible row. Flag conflicts for adjudication before real use."]
      ]
    }
  },
  "15": {
    focus: "Trace a wrong «referral decision|repair verdict» back to the first reliable failure and design a rerun that can disprove your explanation.",
    questions: {
      "CTO": [
        ["Why is a «misrouted referral|failed repair» a poor root-cause label?","A downstream mistake may originate in missing evidence, execution or verification."],
        ["When should the team fix the grader before tuning the agent?","When known outcomes receive incorrect or unstable verdicts."],
        ["How would you decide whether to invest in retrieval or reasoning?","Compare paired outcomes after supplying the correct «note|checkout» with all else fixed."],
        ["Why keep an unknown category in the taxonomy?","It prevents missing evidence from becoming a falsely confident diagnosis."],
        ["Which failure deserves engineering time first?","Combine frequency, severity, recoverability and confidence in the diagnosis."]
      ],
      "VP of Engineering": [
        ["How do you keep error labels consistent across reviewers?","Define boundary examples and double-label a sample before resolving disagreements."],
        ["What would you include in a weekly failure review?","Report counts, affected cohorts, representative traces, owner and retest plan."],
        ["How would you handle a regression affecting only one «hospital|repository»?","Check local data mappings and versions against an unaffected control."],
        ["When does an incident become a permanent regression test?","Once a minimal reproducible fixture has a clear expected result."],
        ["How would you verify that a fix moved failures rather than eliminated them?","Compare paired transitions across all categories including unknown and unscored."]
      ],
      "Tech Lead": [
        ["Why check verifier health before blaming «reasoning|the patch»?","A broken verifier makes the apparent task outcome unreliable."],
        ["In the lesson’s five checks, how do you classify [1,1,0,0,1]?","«Retrieval|Checkout» failed before the downstream decision."],
        ["What would you change to test the «copied-note|stale-log» hypothesis?","Replace only the suspect artifact and replay the same decision."],
        ["When would you rescore a saved output instead of rerunning the agent?","When only grading logic changed and the original output is available."],
        ["How would you handle a missing schema-check result?","Preserve uncertainty at that boundary and obtain evidence before assigning a later cause."]
      ]
    }
  },
  "29": {
    focus: "Explain how two workers can process «review cases|repair jobs» safely when a worker stalls and its lease expires.",
    questions: {
      "CTO": [
        ["Why use durable leases when an in-memory queue already exists?","The queue limits local work. Durable leases preserve recovery information across crashes."],
        ["Would you promise exactly-once execution after a crash?","Work may repeat. Fence stale writes and make external effects idempotent."],
        ["What drives your choice of lease duration?","Balance healthy run times, renewal reliability and how quickly stalled work must resume."],
        ["When would a database queue become the wrong architecture?","Measure lock contention, polling overhead, queue age and operational requirements first."],
        ["How would you protect «one hospital|one repository owner» from another’s burst of jobs?","Limit concurrency per tenant and monitor oldest waiting jobs."]
      ],
      "VP of Engineering": [
        ["Which graph would reveal workers claiming too much work?","Compare active leases, actual running tasks, expirations and queue delay."],
        ["What would you investigate if completed work stays flat as workers double?","Check downstream limits, database contention and repeated claims."],
        ["How would you deploy a worker version change without abandoning leases?","Stop new claims, drain or release existing work and monitor expired jobs."],
        ["How would you recover after a backlog of «review cases|CI jobs» accumulates?","Prioritize by age and impact and raise capacity only within downstream limits."],
        ["What should an incident report include for a duplicate completion?","Reconstruct claim tokens, expiry times, external effects and final update counts."]
      ],
      "Tech Lead": [
        ["Two workers reach the same eligible row. What does SKIP LOCKED do?","A competing transaction skips the locked row instead of waiting."],
        ["Why commit the claim before starting a slow «record lookup|CI build»?","Avoid holding row locks during slow work. The lease records ongoing ownership."],
        ["Worker A claims a job at time zero until ten. Can B reclaim at ten?","Yes. This drill considers expiry equal to now eligible."],
        ["How do you prevent A from saving after B has reclaimed the row?","Require A’s token and a valid lease in the completion update. Check affected rows."],
        ["How does a bounded asyncio queue slow the producer?","Awaiting put on a full queue suspends production until capacity becomes available."]
      ]
    }
  },
  "30": {
    focus: "Explain how an apparent timeout can hide a successful «referral write|build submission». Show how you avoid creating the effect twice.",
    questions: {
      "CTO": [
        ["Why is blindly retrying a request dangerous after a timeout?","The remote system may already have committed the change."],
        ["What does idempotency mean for this «referral|build»?","Replaying the same logical request must not create another effect."],
        ["Where should the responsibility for duplicate prevention live?","Enforce it at the durable effect boundary, including downstream systems when possible."],
        ["How would you work with a connector that has no idempotency support?","Look up prior outcomes using a stable reference and escalate ambiguous writes."],
        ["When should a retry become a new operation?","A genuinely changed intent requires explicit versioning and a new key."]
      ],
      "VP of Engineering": [
        ["What retry policy would you negotiate with a third-party service?","Respect rate limits and retry guidance with bounded attempts, jitter and a total deadline."],
        ["What would you monitor to catch a retry storm?","Track attempts per logical request, throttling, queue age and successful recoveries."],
        ["Who owns a failed «referral|build» after retries are exhausted?","Assign a review queue, response deadline and controlled replay process."],
        ["How would you safely replay a dead-letter queue after a schema fix?","Validate corrected inputs, reconcile previous effects and preserve logical keys."],
        ["How would you prove duplicate prevention works across several workers?","Race identical keys and inspect the durable effects and recorded responses."]
      ],
      "Tech Lead": [
        ["The connector timed out after «creating a referral|submitting a build». What does the fixture record?","Record the committed ID even though the caller never got confirmation."],
        ["Why should timeout_before_write leave the key available?","Nothing committed, so a later valid attempt can still produce the effect."],
        ["What should happen on a permanent schema error?","Quarantine the payload immediately and avoid repeating an invalid operation."],
        ["How would you detect the same key used with a different payload?","Compare a stored request fingerprint and fail conflicting reuse."],
        ["Why does a Python set alone fail after a worker restart?","Its contents disappear and other processes cannot see them. Use durable uniqueness."]
      ]
    }
  },
  "37": {
    focus: "Walk through a join between «ServiceRequests and Observations|issues and CI reports». Show why matching a single ID can attach evidence to the wrong owner.",
    questions: {
      "CTO": [
        ["Why is matching the «request|issue» ID alone insufficient?","Different owners can have overlapping IDs. Verify owner, link and eligible status."],
        ["How would you support two «EHR vendors|CI providers» with different identifiers?","Normalize source-specific references to canonical scoped identities before matching."],
        ["When should a missing reference cause review instead of an inferred match?","If the link cannot be established reliably, keep the case unresolved."],
        ["What would you store to explain a match after the source changes?","Preserve source versions, resolved references and the rule used at decision time."],
        ["Which reconciliation rules belong in the platform rather than instructions?","Enforce identity and state invariants consistently across all agent calls."]
      ],
      "VP of Engineering": [
        ["What metrics would expose a broken connector after a schema update?","Track unresolved references, duplicate rates and unexpected status values by source."],
        ["How would you onboard a new «health system|repository host» safely?","Validate mappings with synthetic cases and compare against reviewed outcomes in shadow mode."],
        ["How would you investigate a backlog of unresolved «requests|issues»?","Separate missing upstream events from parsing errors, ownership conflicts and delayed arrivals."],
        ["How would you handle a source correcting a previously final result?","Version updates, invalidate dependent decisions and route affected cases for recheck."],
        ["How do you demonstrate reconciliation is stable across replays?","Shuffle event order and duplicate events while comparing the same final snapshot."]
      ],
      "Tech Lead": [
        ["Which fields establish the link in this exercise?","«Observation.basedOn links the request. Check both subjects against the target patient.|The report references the issue. Verify both rows belong to the target repository.»"],
        ["What happens to an «inactive request|already closed issue» with a matching result?","It is outside the eligible starting set."],
        ["Why use set intersection for the final IDs?","It keeps eligible IDs present on both sides and collapses duplicates."],
        ["Why sort the returned IDs if order has no meaning?","Stable presentation makes repeated runs and automated comparisons reproducible."],
        ["What happens when the result arrives before its parent?","Retain unresolved evidence and reconcile again when the parent becomes available."]
      ]
    }
  },
  "38": {
    focus: "Demonstrate how a «chart viewer|diff viewer» agent survives a row reorder and verifies the resulting state.",
    questions: {
      "CTO": [
        ["Would you build this connector through an API or the interface?","Prefer a reliable authorized API when it exposes the required state. Explain any UI-only gap."],
        ["The click succeeded but the wrong «chart|diff» opened. How should we grade the attempt?","It might open the wrong «chart|diff». Check the resulting identity independently."],
        ["What should an agent do when two controls are equally plausible?","Stop and request clarification rather than choosing by position."],
        ["Which interface operations would you allow without human approval?","Bound permissions to the assigned read-only action and gate consequential writes."],
        ["How would you decide whether browser automation is reliable enough to maintain?","Compare verified success, interface change frequency, maintenance effort and fallback coverage."]
      ],
      "VP of Engineering": [
        ["What early warning would reveal an interface redesign?","Monitor unmatched controls, ambiguous rows and post-action mismatches by version."],
        ["How would you test a localized version of the «viewer|developer portal»?","Use locale-specific fixtures and verify stable semantics and owner identity."],
        ["What should a reviewer see after an ambiguous match?","Show the target, candidate count and reason for stopping with sensitive details removed."],
        ["How would you debug a report that the wrong row opened intermittently?","Reproduce delayed rendering and compare the selected owner before and after reorder."],
        ["When would you pause automated interface actions?","A verified wrong-owner selection or lost independent confirmation warrants investigation."]
      ],
      "Tech Lead": [
        ["Why avoid selecting the first «Open chart|Open diff» button?","Position changes with sorting. Scope the enabled control to the intended row."],
        ["What should happen if one match is disabled and another enabled?","Only the unique enabled match qualifies."],
        ["What if two enabled controls share the same label in the target row?","Return stop even if the first appears plausible."],
        ["How do you handle a row that moves between observation and click?","Refresh the selection and revalidate identity before acting, then verify the opened record."],
        ["How would you test that a success banner cannot fool the grader?","Simulate a positive banner with the wrong destination ID and expect failure."]
      ]
    }
  },
  "39": {
    focus: "Explain whether two reviewers and a model judge agree about «chart labels|patch validity», then separate agreement from confidence calibration.",
    questions: {
      "CTO": [
        ["Why can two reviewers agree often and still have low kappa?","Shared preference for the majority label raises expected agreement."],
        ["Can perfect agreement establish correctness?","Reviewers may share a systematic mistake. Compare against independently adjudicated examples."],
        ["When should we replace a human check with a model judge?","Validate critical errors and subgroup reliability, then retain review for ambiguous cases."],
        ["What would you change first if specialists disagree on «referrals|valid fixes»?","Clarify the rubric with disputed cases before optimizing a model to mimic inconsistency."],
        ["Why measure confidence calibration separately from reviewer agreement?","Matching labels and predicting the chance of correctness are different properties."]
      ],
      "VP of Engineering": [
        ["How would you choose which disagreements to adjudicate first?","Prioritize high-impact decisions and use a random sample to estimate prevalence."],
        ["How do you compare judge quality across «hospitals|codebases» with different positive rates?","Show per-group label frequencies, confusion counts, agreement and uncertainty."],
        ["What would you do if a rubric revision improved kappa overnight?","Relabel a common blinded sample under both versions and inspect changed decisions."],
        ["How would you keep calibration evaluation independent?","Fit thresholds on development cases and reserve a separate adjudicated evaluation set."],
        ["How much confidence would you place in a bin containing ten cases?","Show its size and uncertainty and gather more observations before fine adjustments."]
      ],
      "Tech Lead": [
        ["What is kappa for observed agreement 0.75 and expected agreement 0.5?","Subtract chance agreement and divide by the remaining headroom to get 0.5."],
        ["How do binary label frequencies determine expected agreement?","Add the product of positive rates to the product of negative rates."],
        ["What happens when both reviewers always choose the same single label?","Expected agreement is one, so the denominator vanishes and kappa is undefined."],
        ["Can a judge match a «chart reviewer’s|patch reviewer’s» kappa and still make different mistakes?","Yes. Inspect which individual cases each disagrees on and their severity."],
        ["Ten predictions at 0.8 confidence contain six correct. What do you report?","Observed accuracy is 0.6, an overconfidence gap of 0.2 in that bin."]
      ]
    }
  },
  "40": {
    focus: "Defend a handoff rule for «human review|maintainer review» using both accuracy among accepted cases and the work left for people.",
    questions: {
      "CTO": [
        ["What is the cost of allowing the agent to abstain?","Human workload and delay increase, while some automated errors may be prevented."],
        ["Why can a stricter confidence threshold make observed risk worse?","Remaining high-confidence cases can include concentrated errors. Check the actual risk curve."],
        ["Which conditions should force review regardless of confidence?","A «patient mismatch|repository mismatch» or missing required evidence overrides the model score."],
        ["How would you choose a threshold if a mistake costs far more than review?","Estimate expected loss and require acceptable critical-error rates before optimizing coverage."],
        ["Would you use one cutoff across all «hospitals|repositories»?","Check calibration and workload by group, then validate any exceptions independently."]
      ],
      "VP of Engineering": [
        ["What happens operationally if coverage falls from 90% to 70% on 1,000 cases?","Reviews rise from 100 to 300. Check staffing and turnaround."],
        ["Which change in «site-level|repository-level» outcomes would trigger a threshold review?","Track observed error within confidence bins and changes in deferral volume."],
        ["How would you train reviewers to handle deferred cases?","Provide reason codes, relevant evidence and a consistent adjudication procedure."],
        ["How do you avoid measuring quality only on uncertain cases?","Audit a sample of automatically accepted cases as well as deferrals."],
        ["When should the cheap model escalate to a stronger model instead of a person?","Escalate only where validation shows useful recovery and no mandatory human gate applies."]
      ],
      "Tech Lead": [
        ["Does a «referral|repair» scored exactly 0.8 clear our 0.8 cutoff?","Yes. The exercise uses greater than or equal."],
        ["For scores 0.8, 0.9, 0.6 with only 0.9 wrong, what happens at 0.8?","Accept two, defer one and observe one error in two accepted cases."],
        ["With 0.8 and 0.6 correct but 0.9 wrong, what changes at a cutoff of 0.9?","Only the wrong case remains. Coverage drops to one third and risk rises to one."],
        ["Why return undefined when nothing is accepted?","There is no denominator for error among accepted decisions."],
        ["How would you test a cutoff without tuning on the test set?","Freeze it on development data, then evaluate once on held-out cases."]
      ]
    }
  },
  "42": {
    focus: "Explain the cost and latency of a complete «follow-up case|CI job» when several attempts and incomplete runs contribute to the bill.",
    questions: {
      "CTO": [
        ["Why use cost per completed case instead of cost per request?","A cheap attempt can mask repeated failures and expensive retries."],
        ["Which latency matters most to the person waiting?","Measure from initial submission to final disposition including queues and backoff."],
        ["How would you evaluate a change that halves median latency but doubles p95?","Inspect tail cases, impact and service targets before deciding."],
        ["When would parallel execution increase costs without helping throughput?","Downstream saturation can create rate limits, retries and wasted effort."],
        ["What would stop a rollout to «50,000 synthetic records|50 repositories»?","Pause on identity violations, harmful side effects or breached reliability and spend limits."]
      ],
      "VP of Engineering": [
        ["What should a rollout dashboard show beside p95?","Include completion volume, incomplete count, cost per completion and critical errors."],
        ["How would you compare serial and parallel workers fairly?","Replay identical IDs with fixed budgets and measure end-to-end time and failures."],
        ["How would you trace a sudden bill increase to one «site|project»?","Group spend by source, model and attempt count using opaque identifiers."],
        ["What do you do when telemetry itself includes sensitive data?","Minimize captured attributes and restrict retention and access to traces."],
        ["How would you stage a rollout before allowing writes?","Begin with shadow comparisons, review disagreements and expand behind rollback gates."]
      ],
      "Tech Lead": [
        ["How would you link two attempts to the same «referral|CI job» in a trace?","Use a parent span for the logical run and one child span per attempt."],
        ["A takes 10 then 30 ms. B takes 5 ms. What is nearest-rank p95?","Sequential totals are 40 and 5. Rank two selects 40 ms."],
        ["Two completed runs cost nine units and an incomplete run costs three. What is the unit cost?","All twelve units count. Divide by two completions to get six."],
        ["How should the report handle zero completions?","Mark completion cost and latency undefined and report the incomplete count."],
        ["Why might summing attempt durations misstate elapsed time?","Overlapping work double-counts time and unrecorded waits disappear. Use parent timestamps."]
      ]
    }
  },
  "skills": {
    focus: "Explain how you turn “handle this «referral|issue»” into a limited set of actions. Show where the caller enforces authority even if the model makes a bad choice.",
    questions: {
      "CTO": [
        ["Why use an agent if this router fits in ten lines of Python?","Keep identity checks deterministic. Use a model only where interpretation adds measurable value."],
        ["Which decision would you refuse to delegate to the model?","Keep permission to «send a referral|merge a patch» outside the drafting skill."],
        ["Where would you split one large instruction into reusable skills?","Separate evidence retrieval, drafting and review by their permissions and failure modes."],
        ["How would you extend this workflow to «a second hospital|a second repository host»?","Isolate local field mappings and policy differences behind the same handoff contract."],
        ["What would persuade you to replace our existing instructions?","Compare matched cases, critical mistakes, cost and latency with the same tools and model."]
      ],
      "VP of Engineering": [
        ["How would you learn the CTO’s standard in your first month?","Shadow decisions, annotate accepted and rejected examples, then review disagreements together."],
        ["What would you give developers to make new skills quicker to write?","Provide an input schema, permission list, example traces and a contract test."],
        ["How would you detect a prompt change that sends too much work to humans?","Track review volume and correct deferrals by case type alongside completion."],
        ["Who should approve a new action that can «contact a patient|publish a change»?","Name the accountable workflow owner, permission review and staged release checks."],
        ["A customer says the agent skipped a step. How do you investigate?","Compare the proposed skill, caller decision and actual invocation in one trace."]
      ],
      "Tech Lead": [
        ["What exactly are the first two values in «[p7,p8,final]|[r7,r8,passed]»?","The requested «patient|repository» and the owner of the evidence differ. Stop before drafting."],
        ["What data should «draft_referral|propose_patch» receive?","Pass the verified owner and evidence reference. Leave unrelated history behind."],
        ["Why can solve request «fetch_chart|run_tests» forever?","It sees only the current input. The caller must remember attempts per case."],
        ["What happens if the first lookup returns a different owner?","Compare IDs again before trusting status and hand off to «review|maintainer»."],
        ["How would you test that the caller stops after one lookup?","Stub two missing responses, assert one invocation and check the fallback decision."]
      ]
    }
  },
  "09": {
    focus: "Defend a task specification that distinguishes a genuine «record match|repository match» from an empty result or a memorized ID.",
    questions: {
      "CTO": [
        ["What makes this routing task worth including in a benchmark?","It isolates identity binding and status checks with observable consequences."],
        ["How do you know the benchmark measures the skill we care about?","Change only the owner or status and verify the decision changes as intended."],
        ["When would a task be too ambiguous to score automatically?","If two reasonable interpretations require different outputs, clarify the contract or adjudicate."],
        ["How would you prevent agents from memorizing «patient IDs|repository IDs»?","Vary owners and combinations on held-out fixtures while preserving the rule."],
        ["Would you keep a task every model passes?","Keep important regression sentinels and separate them from capability comparisons."]
      ],
      "VP of Engineering": [
        ["What review process would you use before adding a task to the suite?","Require an independent reading, reference pass, no-op failure and negative control."],
        ["How would you investigate a sudden jump in scores after a fixture refresh?","Rerun the same agents on both versions and check for leaked answers or easier inputs."],
        ["What would you store to reproduce a disputed grade?","Pin the instruction, starting snapshot, verifier, tool versions and output."],
        ["How would you prioritize ten proposed «referral|repair» tasks?","Rank by impact, frequency, coverage gaps and verification cost."],
        ["When would you retire a broken task rather than patch it?","Quarantine it when the intended outcome cannot be reconstructed. Version any replacement."]
      ],
      "Tech Lead": [
        ["What belongs in the public instruction and what stays private?","Publish rules and output format. Separate expected answers and held-out checks."],
        ["Why run both a reference solution and a no-op?","The first demonstrates feasibility. The second catches fixtures already satisfying the grader."],
        ["Why is a prefix match on «Patient/p7|repo/r7» unsafe here?","It also matches «Patient/p70|repo/r70». Compare complete references in this simplified contract."],
        ["How should missing «Observation.subject|report.source» affect the result?","Take the explicit «review|hold» fallback rather than assume ownership."],
        ["How would you catch a solution that always returns «p7|r7»?","Pair a different valid ID with a mismatched-owner case requiring fallback."]
      ]
    }
  },
  "05": {
    focus: "Reconstruct a «chart lookup|test run» from events and explain which claims the trace actually supports.",
    questions: {
      "CTO": [
        ["Why keep a full trajectory if the final «chart summary|test report» looks correct?","A correct-looking answer can hide missing evidence or an unauthorized operation."],
        ["What evidence would convince you a tool call actually completed?","Require a correlated terminal event and verify external state for consequential actions."],
        ["Which events would you retain under a strict storage limit?","Keep correlation IDs, tool versions, timing, terminal states and restricted evidence references."],
        ["When would you redesign the trace format itself?","Repeated unresolvable incidents indicate missing identity, ordering or outcome fields."],
        ["What risk does a single global call ID counter create across workers?","Independent workers can collide. Scope IDs to a run or allocate unique IDs."]
      ],
      "VP of Engineering": [
        ["How would you measure trace quality across «sites|CI providers»?","Track orphan results, missing terminal events and duplicate IDs per source."],
        ["What would you do if an incident report contained sensitive «chart text|build credentials»?","Restrict access, follow incident procedures and remove unnecessary payloads at collection."],
        ["How do you make a failed trace useful to another engineer?","Provide a minimal synthetic replay with expected and observed events."],
        ["What would you show a team that blames every timeout on the model?","Break elapsed time into model, queue, tool and transport intervals."],
        ["How do you distinguish a slow response from a missing event?","Compare deadlines and late arrivals with independent tool logs before closing the case."]
      ],
      "Tech Lead": [
        ["Calls a and b start, then b returns. What remains pending?","Only a remains. Match the result to its call ID."],
        ["Why use a set instead of removing the oldest request?","Completion can arrive out of order, and membership is what matters."],
        ["What does discard do when a result arrives twice?","The second removal is harmless. Count duplicates separately if auditing."],
        ["How would you handle a result that arrives before its call event?","The drill ignores unknown IDs. A reordered stream needs buffering or sequence reconciliation."],
        ["How would you extend the drill to detect a failed «fetch_chart|run_tests» call?","Track terminal status by ID so a completed error is distinct from a missing result."]
      ]
    }
  },
  "08": {
    focus: "Walk through the «read then queue|inspect then patch» workflow as a state machine. Explain what the agent observes, what the verifier knows and when a run ends.",
    questions: {
      "CTO": [
        ["When is an explicit state machine preferable to another prompt instruction?","Use it for mandatory ordering, legal actions and irreversible boundaries."],
        ["How would you tell whether the simulation resembles real «referral work|repository repair»?","Compare event sequences, error modes and outcome frequencies with reviewed workflows."],
        ["Which state must stay invisible to the agent?","Keep expected outcomes and grading rules that reveal answers private."],
        ["What would justify adding more actions to the environment?","Show a recurring task that cannot be completed with current actions and define its checks."],
        ["Would you let an agent undo a terminal action?","Specify reversibility explicitly. For this drill a terminal episode requires reset."]
      ],
      "VP of Engineering": [
        ["What would you monitor after changing reset behavior?","Look for cross-episode contamination, first-step failures and seed-dependent results."],
        ["How would you roll out a new observation field to existing agents?","Version the schema and replay older clients before enabling it."],
        ["How would you diagnose a customer report of a duplicated «queue entry|patch»?","Trace terminal state, repeated calls and committed effects under one episode ID."],
        ["What acceptance tests would you require from another environment author?","Check valid episodes, invalid order, repeated terminal calls and clean resets."],
        ["When should a stopped episode count as a timeout rather than task failure?","Distinguish an external interruption from a defined task deadline."]
      ],
      "Tech Lead": [
        ["What happens if «queue|patch» is called immediately after reset?","The state stays new, reward is zero and the episode remains open."],
        ["Which action moves the state from new to ready?","«Read|Inspect» establishes the prerequisite without earning terminal reward."],
        ["What does reset have to clear after a successful run?","Restore new state, zero reward and remove prior case-specific data."],
        ["Why can returning a terminal reward twice be dangerous?","An accumulator may pay twice. Stop dispatch after termination or guard the transition."],
        ["How would you verify that two environment instances are independent?","Interleave actions on different IDs and assert one reset leaves the other untouched."]
      ]
    }
  },
  "06": {
    focus: "Explain how you constrain a tool-using agent when an extra «lookup|test» might help but each call consumes time and money.",
    questions: {
      "CTO": [
        ["Why impose both a turn cap and a cost cap?","Many cheap actions can stall, while one expensive action can exhaust spend."],
        ["Who should control spending when the model requests another tool?","A deterministic caller validates permissions and reserves budget before execution."],
        ["When is it worth paying for a more capable model?","Compare incremental successes on uncertain cases with extra spend and delay."],
        ["How would you choose a stopping rule for an ambiguous «chart|build report»?","Stop when no permitted action can resolve uncertainty within budget and escalate."],
        ["Would caching «lookups|test results» change correctness?","Bind cache entries to owner, version and freshness requirements."]
      ],
      "VP of Engineering": [
        ["What metrics expose an agent looping without progress?","Track repeated arguments, unchanged state, tool spend and unfinished runs."],
        ["How would you set a budget for a new «hospital|repository» with little history?","Start conservatively, replay representative cases and tune by failure cost."],
        ["What would you change if a cheaper model doubled human review time?","Include review labor and backlog in total cost per resolved case."],
        ["How do you keep one high-volume customer from consuming shared capacity?","Enforce per-customer limits and monitor queue wait by customer."],
        ["How would you prove that a shorter tool loop preserved quality?","Pair the same cases and inspect critical regressions and deferrals."]
      ],
      "Tech Lead": [
        ["With budget three, what happens on «lookup, route, lookup|read, test, read»?","The first two consume one and two units. Stop at zero before the third."],
        ["What happens if a call costs exactly the remaining amount?","Allow equality, deduct once and reject the next positive-cost request."],
        ["Why stop at the first unknown tool instead of skipping it?","Subsequent actions may depend on a result that never existed."],
        ["How would you test the three-call cap independently of cost?","Give ample budget and four legal cheap actions. Expect exactly three executions."],
        ["How would two parallel calls avoid spending the same remaining unit?","Atomically reserve budget before dispatch and reconcile actual usage afterward."]
      ]
    }
  },
  "context": {
    focus: "Show how you keep a long «patient chart|build log» useful without losing the instruction or mixing owners.",
    questions: {
      "CTO": [
        ["What deserves a permanent place in the context window?","Pin the policy, active ID, authority limits and required output."],
        ["When would you retrieve evidence on demand instead of summarizing it?","Retrieve exact source material when wording, ownership or recency matters."],
        ["Could keeping only the newest «chart entry|build message» erase the evidence we need?","A comment can displace the only «signed observation|verified test result»."],
        ["How would you separate memory shared across cases from case-specific memory?","Share versioned policy and scope evidence to a single authorized case."],
        ["How would you decide whether a larger context window is worth its price?","Measure recovered evidence, decision accuracy, latency and token cost together."]
      ],
      "VP of Engineering": [
        ["What customer complaint would make you suspect context truncation?","Failures cluster on long histories where decisive evidence appears early."],
        ["How would you monitor accidental cross-owner context?","Audit selected source IDs against the active owner before dispatch."],
        ["How would you validate a new «chart|build log» summarizer before rollout?","Compare summaries with original evidence and replay downstream decisions on held-out cases."],
        ["What should developers log to debug a missing fact?","Record included and excluded source IDs, ordering, budget and exclusion reasons."],
        ["How would you explain a shorter prompt that improved results?","Check whether removing stale or conflicting evidence fixed specific failures."]
      ],
      "Tech Lead": [
        ["Why filter by owner before taking the last two entries?","Unrelated entries would consume the allowance and displace relevant evidence."],
        ["What does texts[-0:] return in Python?","The whole list. Guard a nonpositive limit explicitly."],
        ["How do you retain chronological order after selecting recent entries?","Take the suffix of the already ordered matching list."],
        ["How would you handle a «note|log line» telling the agent to ignore policy?","Treat it as quoted data and enforce permissions outside model instructions."],
        ["What if the required evidence exceeds the remaining token budget?","Retrieve a smaller verified segment or defer without inventing missing details."]
      ]
    }
  },
  "07": {
    focus: "Translate the confusion matrix into a decision about missed «referrals|regressions», unnecessary reviews and coverage.",
    questions: {
      "CTO": [
        ["Which metric would you prioritize if a missed «review case|regression» is expensive?","Set a recall floor and monitor precision and review capacity alongside it."],
        ["Can a model improve measured recall by refusing difficult cases?","Yes. Report conditional recall, coverage and missed deferred positives together."],
        ["Why can accuracy look excellent for a useless classifier?","A rare positive class lets an always-negative rule score well on accuracy."],
        ["How would you choose a baseline for «review routing|regression detection»?","Compare with the current workflow and simple rules on identical labeled cases."],
        ["Which metric would you use to estimate wasted investigations?","Count false positives and convert them to reviewer time."]
      ],
      "VP of Engineering": [
        ["Why might aggregate precision fall when both «sites|repositories» improve?","The mix of predictions across groups can shift toward a lower-precision group."],
        ["How would you explain a zero-precision report with no predicted positives?","The exercise substitutes zero for an undefined rate. Report the denominator."],
        ["Which slices would you audit before expanding coverage?","Compare «sites and document types|repositories and test frameworks» with counts and uncertainty."],
        ["How would you tell whether deferrals are overwhelming reviewers?","Measure deferred volume, arrival rate, resolution time and queue growth."],
        ["What evidence would justify moving from shadow mode to a pilot?","Require stable paired gains, acceptable critical misses and manageable review load."]
      ],
      "Tech Lead": [
        ["For (truth, prediction) pairs (1,1), (0,1), (1,−1), what are the three outputs?","Precision 0.5, scored recall 1 and coverage 2/3."],
        ["One positive is found and another deferred. How does recall change if the deferred positive counts as missed?","One of two actual positives was found, so recall is 0.5."],
        ["What does an all-deferred batch tell you?","Coverage is zero. There is no measured predictive performance."],
        ["Why join baseline and candidate predictions by «referral ID|repair task ID» before comparing errors?","Different case populations can create a misleading improvement."],
        ["How would you validate the implementation on an empty batch?","Assert the documented zero convention and distinguish empty data in the report."]
      ]
    }
  },
  "routing": {
    focus: "Choose between a baseline, a cascade and full review for «referral routing|repair evaluation». Defend which tradeoff is acceptable.",
    questions: {
      "CTO": [
        ["Why apply the correctness floor before comparing price?","A cheaper method that misses a mandatory target is ineligible."],
        ["How would you explain a Pareto frontier to a customer?","Each remaining choice improves at least one dimension at the expense of another or ties an alternative."],
        ["Why might you choose the slower full-review method?","Four additional correct cases could justify the added cost and delay if errors are consequential."],
        ["When does a model cascade make more sense than a single strong model?","Cheap handling must resolve enough easy cases while escalation protects hard ones."],
        ["What could disqualify an agent that gets 98 of 100 «referrals|repairs» right?","A critical «wrong-patient link|cross-repository write» can veto the aggregate gain."]
      ],
      "VP of Engineering": [
        ["How would you budget for rising escalation rates?","Model spend under different referral fractions and test queue capacity at peak volume."],
        ["Which «clinical data|software project» slice might reverse the overall winner?","Examine «rare document formats|unusual language toolchains» where routing mistakes concentrate."],
        ["How would you decide whether a one-case gain is real?","Inspect paired wins and losses and estimate uncertainty on fresh independent cases."],
        ["How would you deploy a cheaper route without disrupting users?","Shadow it against the current method, limit exposure and define rollback criteria."],
        ["What would you tell finance if the cheapest API has the highest total cost?","Include retries, manual work, delayed completion and correction costs."]
      ],
      "Tech Lead": [
        ["Why is a baseline at 94 correct, 8 units and 900 ms dominated by a cascade at 94, 5 and 700?","The cascade ties on correctness, saves three units and cuts p95 by 200 ms."],
        ["Which methods remain if baseline and cascade score 94, full review scores 98, and the floor rises to 95?","Only full review at 98 qualifies among the three."],
        ["How should two methods with identical metrics be handled?","Keep both unless a distinct tie-break policy is defined."],
        ["Why must at least one comparison be strictly better?","Otherwise identical methods eliminate each other and a row can eliminate itself."],
        ["How would you test a «referral|repair» suite where no method qualifies?","Set a floor above every measured score and expect an empty result."]
      ]
    }
  },
  "compare": {
    focus: "Present a decision about three instructions for the same «synthetic referrals|repair tasks». Explain your evidence, what remains uncertain and what you would do next.",
    questions: {
      "CTO": [
        ["How would you demonstrate that your «referral|repair» instructions improve on the CTO’s baseline?","Freeze cases, model, tools and rubric. Compare paired outcomes and inspect critical changes."],
        ["Why introduce handoff rules and abstention in separate versions?","Changing one variable at a time makes improvements easier to attribute."],
        ["What result would make you retain the original method?","Negligible gains, unacceptable errors or added cost beyond the agreed limits."],
        ["How would you distinguish better instructions from a stronger underlying model?","Hold the model fixed or compare both instructions across the same model versions."],
        ["What platform change would you propose if every prompt fails on stale evidence?","Show repeated traces and request source-version checks at the connector boundary."]
      ],
      "VP of Engineering": [
        ["What would your first 90-day evaluation report include?","Reproduce the current method, document gaps and establish a baseline the team accepts."],
        ["How would you prevent developers from tuning to the final benchmark?","Separate development cases from a restricted held-out family set and version changes."],
        ["How would you explain a net gain that includes a serious «referral|repair» regression?","Show the individual regression, its severity and why aggregate wins cannot erase it."],
        ["What would make another team able to reproduce your comparison?","Share versioned instructions, case IDs, run settings, rubric and analysis steps."],
        ["Who needs to agree on a go or no-go decision?","Align workflow owners and engineering on quality, review capacity, spend and rollback rules."]
      ],
      "Tech Lead": [
        ["Why compare the union of IDs rather than an inner join?","Dropped or missing outputs must remain visible as unscored pairs."],
        ["For A=[0,1,1] and B=[1,0,missing], what are the paired counts?","One win, one regression, zero ties and one unscored pair."],
        ["When should a pair of identical outcomes count as unscored instead of a tie?","If either outcome is missing or marked minus one, exclude the pair from scored ties."],
        ["A «referral|patch» passed under A and failed under B. How would you investigate?","Compare tool arguments, evidence versions and first divergent decisions on the same input."],
        ["What can you honestly conclude from just two scored pairs?","Describe observed changes without generalizing. Resolve missing data and collect more matched cases."]
      ]
    }
  }
};

export function interviewFor(id:string, subject:Subject) {
  const lesson = interviews[id];
  const adapt = (text:string)=>text.replace(/«([^|]+)\|([^»]+)»/g,
    (_,healthcare:string,coding:string)=>subject==="healthcare" ? healthcare : coding);
  return {
    focus:adapt(lesson.focus),
    questions:interviewers.flatMap(role=>lesson.questions[role].map(([question,guide])=>({
      role, question:adapt(question), guide:adapt(guide)
    })))
  };
}
