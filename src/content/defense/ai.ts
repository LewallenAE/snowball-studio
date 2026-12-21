import type { Unit } from "../types";

export default {
  "uv": [
    {
      "construct": "uv init --package",
      "mechanics": "Scaffolds project metadata, a build system, and an importable package under src.",
      "failureMode": "A script that runs in the checkout may not import after installation.",
      "misconception": "Scaffolding neither publishes the distribution nor resolves all dependencies.",
      "answer": "I scaffold a package because other tooling must import the verifier. I then test the installed distribution from outside the checkout.",
      "followUps": [
        "Why might testing only from the repo give a false green?"
      ]
    }
  ],
  "metadata": [
    {
      "construct": "[project] name",
      "mechanics": "Defines the distribution name that installers and dependency metadata use.",
      "failureMode": "A wrong name can make installation fail or fetch a different distribution.",
      "misconception": "The distribution name is not necessarily the Python import path.",
      "answer": "I name the distribution in pyproject.toml and separately verify its public import name. Changing metadata does not rename the Python package.",
      "followUps": [
        "What would you inspect if pip succeeds but the import fails?"
      ]
    }
  ],
  "layout": [
    {
      "construct": "from caisson import verify",
      "mechanics": "Resolves the installed package and the verify name exposed by it.",
      "failureMode": "The package may install but lack that export, or not be importable from an uninstalled src layout.",
      "misconception": "A function somewhere under src is not automatically available via a package-level import.",
      "answer": "I test the documented public import after installing the distribution. Doing it outside the checkout helps expose missing files or exports.",
      "followUps": [
        "How would you tell a missing package from a missing export?"
      ]
    }
  ],
  "base": [
    {
      "construct": "FROM python:3.12.8-slim-bookworm",
      "mechanics": "Selects the base image filesystem and configuration with a specified Python release and slim Debian variant.",
      "failureMode": "A dependency that must compile from source can fail because system headers or build tools are absent.",
      "misconception": "A patch tag is not immutable like a digest.",
      "answer": "I pin the Python version and Debian variant to narrow runtime variation. For exact reproduction I use a digest and update it deliberately.",
      "followUps": [
        "How would you compile an extension without shipping the compiler?"
      ]
    }
  ],
  "work": [
    {
      "construct": "WORKDIR /app",
      "mechanics": "Creates and selects an absolute directory for later relative Dockerfile destinations and commands.",
      "failureMode": "A relative directory inherited from an updated base can make files land somewhere unexpected.",
      "misconception": "WORKDIR does not change the host build context or create a volume.",
      "answer": "I set an absolute working directory so relative destinations land in a predictable place. COPY's source still comes from the build context.",
      "followUps": [
        "Where does COPY project/ ./ look for project?"
      ]
    }
  ],
  "tool": [
    {
      "construct": "COPY --from=... /uv /bin/uv",
      "mechanics": "Copies the named executable out of an external image into the current build stage.",
      "failureMode": "A floating installer release can stop understanding the expected lockfile or change sync behavior.",
      "misconception": "Only the named file is copied, not the external image's full runtime or environment.",
      "answer": "I use the tool image as a source for a single installer binary. A digest makes that tool artifact as reproducible as the runtime base.",
      "followUps": [
        "What might cause an exec format error after copying a binary?"
      ]
    }
  ],
  "copy": [
    {
      "construct": "COPY project/ ./",
      "mechanics": "Copies the directory's contents from the build context into the image's working directory.",
      "failureMode": "A missing lockfile breaks frozen installation and an unfiltered context can accidentally include secrets in a layer.",
      "misconception": "Docker does not apply .gitignore automatically.",
      "answer": "I restrict what enters the build context and copy the metadata, lock, and source explicitly. I verify the image build does not depend on my local virtual environment.",
      "followUps": [
        "Why is deleting a secret from a later image layer insufficient?"
      ]
    }
  ],
  "sync": [
    {
      "construct": "uv sync --frozen --project /app",
      "mechanics": "Synchronizes the selected project environment from its existing lock without rewriting or checking freshness.",
      "failureMode": "A newly declared dependency missing from the lock may remain uninstalled.",
      "misconception": "Frozen does not mean fresh or offline.",
      "answer": "I run frozen sync against a lock that CI has already checked for freshness. Lock preservation and metadata consistency are separate checks.",
      "followUps": [
        "How would CI detect a dependency added only in pyproject.toml?"
      ]
    }
  ],
  "modelImport": [
    {
      "construct": "from pydantic import BaseModel",
      "mechanics": "Binds the base class used to construct Pydantic models; validation happens when data enters a validation API.",
      "failureMode": "If the library is absent in the runner, import fails before any verdict is produced.",
      "misconception": "Python's annotations alone do not validate input dictionaries.",
      "answer": "I put a Pydantic model at the verifier's input boundary. An import failure is runner infrastructure, not a verdict on a submitted task.",
      "followUps": [
        "How would a preflight distinguish a missing library from a rejected payload?"
      ]
    }
  ],
  "field": [
    {
      "construct": "passed: StrictBool",
      "mechanics": "Requires a real Boolean and rejects coercion from strings and numbers.",
      "failureMode": "A raw nonempty string such as false is truthy and can inflate passes.",
      "misconception": "StrictBool does not retroactively validate arbitrary values elsewhere in the app.",
      "answer": "I reject non-Boolean verdicts rather than relying on truthiness or coercion. That keeps a malformed response distinct from a legitimate false.",
      "followUps": [
        "How would you aggregate malformed and false verdicts separately?"
      ]
    }
  ],
  "model": [
    {
      "construct": "class Verdict(BaseModel)",
      "mechanics": "Creates a validation schema with a required strict Boolean result.",
      "failureMode": "A missing or wrongly typed verdict can be treated as a success if unchecked.",
      "misconception": "Structural validity does not prove a verdict is correct.",
      "answer": "I validate incoming verdicts before aggregation. Only a valid verdict enters the pass or fail count; malformed values go to a separate error category.",
      "followUps": [
        "What test cases show that this schema is doing useful work?"
      ]
    }
  ],
  "fieldImport": [
    {
      "construct": "from pydantic import Field",
      "mechanics": "Imports a helper that attaches validation constraints to model fields.",
      "failureMode": "An unresolved Field name can fail when the model class body runs, before scoring starts.",
      "misconception": "Importing Field does not itself put constraints on every annotated field.",
      "answer": "I declare model constraints explicitly with Field and verify invalid examples actually get rejected. I smoke-test model imports in the built image.",
      "followUps": [
        "How would you detect a schema change that silently removed a bound?"
      ]
    }
  ],
  "bounded": [
    {
      "construct": "Field(ge=0, le=1, strict=True)",
      "mechanics": "Validates the numeric reward against inclusive zero and one bounds.",
      "failureMode": "A malformed score of 12 can dominate an average or a training update.",
      "misconception": "Strict typing is not a range check by itself.",
      "answer": "I reject rewards outside the declared domain instead of silently clipping them. That lets me distinguish invalid telemetry from an ordinary low score.",
      "followUps": [
        "What inputs would you test at and immediately beyond the endpoints?"
      ]
    }
  ],
  "oracle": [
    {
      "construct": "assert verify(oracle).passed",
      "mechanics": "Executes the trusted solution through the same verifier and requires a pass.",
      "failureMode": "A broken setup can reject correct submissions across a whole batch.",
      "misconception": "An oracle pass is not enough to prove known-bad cases fail.",
      "answer": "I gate evaluation on a positive control that goes through the actual harness. I also exercise negative controls because a permissive grader can pass the oracle too.",
      "followUps": [
        "If the oracle passes locally but fails in CI, what do you compare first?"
      ]
    }
  ],
  "nop": [
    {
      "construct": "assert not verify(noop).passed",
      "mechanics": "Requires the untouched task to obtain an actual failing verdict.",
      "failureMode": "A grader that passes the initial state can award unearned success.",
      "misconception": "A crash or missing verdict is not a valid negative-control failure.",
      "answer": "I use the unchanged state as a negative control. It has to fail cleanly, rather than crash for an unrelated reason.",
      "followUps": [
        "Which wrong fixture would you add beyond the unchanged state?"
      ]
    }
  ],
  "argv": [
    {
      "construct": "argument vector and --name",
      "mechanics": "Passes arguments separately without a shell by default and gives Docker an explicit container name.",
      "failureMode": "Reused names cause conflicts and make resource ownership ambiguous during cleanup.",
      "misconception": "Shell-free execution does not validate that an argument is intended.",
      "answer": "I use a list of arguments and assign a unique per-run name. Cleanup targets the resource recorded for that run.",
      "followUps": [
        "What do you do if the launch response is lost?"
      ]
    }
  ],
  "network": [
    {
      "construct": "--network=none",
      "mechanics": "Places the workload in a container network namespace with loopback but no external interface in the standard none mode.",
      "failureMode": "Default networking can introduce unintended external dependencies and flaky test outcomes.",
      "misconception": "Network isolation does not replace filesystem, identity or resource controls.",
      "answer": "I disable external networking for offline fixtures. That makes results less dependent on external state but is not a complete containment policy.",
      "followUps": [
        "What would you change if a legitimate dependency requires a local service?"
      ]
    }
  ],
  "caps": [
    {
      "construct": "--cpus and --memory",
      "mechanics": "Applies CPU quota and a memory limit through the container runtime.",
      "failureMode": "Throttling can make a job take longer, and exceeding memory can cause an OOM kill instead of a test result.",
      "misconception": "A CPU quota is not a wall-clock timeout.",
      "answer": "I bound CPU and memory per workload and enforce a separate execution deadline. I distinguish exhaustion from an ordinary failing assertion.",
      "followUps": [
        "What evidence would you keep to distinguish OOM from a bad submission?"
      ]
    }
  ],
  "readonly": [
    {
      "construct": "--read-only",
      "mechanics": "Makes the root filesystem read-only while separately mounted paths keep their own access policy.",
      "failureMode": "Tools expecting to write caches or scratch files can fail before reaching the fixture.",
      "misconception": "Read-only root does not make every mounted path read-only.",
      "answer": "I keep the image filesystem read-only and supply only the explicit writable scratch paths needed. Anything written there is treated as per-run state.",
      "followUps": [
        "What would you inspect if writes under /tmp suddenly fail?"
      ]
    }
  ],
  "uid": [
    {
      "construct": "--user=UID:GID",
      "mechanics": "Runs the process under a specified numeric identity instead of the image default.",
      "failureMode": "A new UID may be unable to read fixtures or write its scratch mount.",
      "misconception": "Non-root does not automatically make files writable by the chosen identity.",
      "answer": "I use a non-root runtime identity and check permissions against the actual mounted fixtures. The user setting changes the process identity, not the ownership of mounted files.",
      "followUps": [
        "How would you verify access without changing the fixture to world-writable?"
      ]
    }
  ],
  "run": [
    {
      "construct": "subprocess.run capture and timeout",
      "mechanics": "Buffers stdout and stderr separately, decodes them as text, and raises on timeout even with check=False.",
      "failureMode": "An unusually verbose process can exhaust memory before the time budget expires.",
      "misconception": "A time limit is not an output-size limit.",
      "answer": "I keep both streams and the status for bounded local fixtures. For uncontrolled output I use explicit byte bounds rather than relying on timeout.",
      "followUps": [
        "How would you retain useful failure context without capturing all output?"
      ]
    }
  ],
  "streams": [
    {
      "construct": "stdout and stderr",
      "mechanics": "Keeps the machine-readable result separate from diagnostic logging.",
      "failureMode": "Mixing text logs into the report channel can make a valid result fail to parse.",
      "misconception": "Stderr by itself does not prove a nonzero exit or failed trial.",
      "answer": "I parse only the report stream and retain diagnostics independently. I check both the reported contract and process status before deciding the outcome.",
      "followUps": [
        "What would you record for exit zero with malformed stdout?"
      ]
    }
  ],
  "timeout": [
    {
      "construct": "except subprocess.TimeoutExpired",
      "mechanics": "Separates a client subprocess deadline from an ordinary exit and its status.",
      "failureMode": "The daemon-managed container may outlive a timed-out Docker CLI process.",
      "misconception": "A timeout sentinel does not prove the container is gone or that the verifier reached a verdict.",
      "answer": "I record timeouts separately from test failures. I reconcile the named container even when the subprocess never returns a normal result.",
      "followUps": [
        "How would you check whether the timeout left work running?"
      ]
    }
  ],
  "teardown": [
    {
      "construct": "docker rm -f name",
      "mechanics": "Asks Docker to force-stop and remove the named container.",
      "failureMode": "Ignoring teardown errors can leave an active workload consuming resources.",
      "misconception": "Receiving a CompletedProcess object is not proof the removal succeeded.",
      "answer": "I remove only the run's owned container and inspect the result. I reconcile later when the daemon response leaves the state unclear.",
      "followUps": [
        "What result indicates the resource is already absent?"
      ]
    }
  ],
  "finally": [
    {
      "construct": "try/finally cleanup",
      "mechanics": "Executes the finalizer during normal exit or exception unwinding while Python is still alive.",
      "failureMode": "A raised cleanup exception can obscure the original error in the top-level outcome.",
      "misconception": "Finally cannot guarantee cleanup after a hard kill or host failure.",
      "answer": "I attempt cleanup in finally and preserve evidence from both execution and cleanup. A separate reconciler handles resources left after process loss.",
      "followUps": [
        "How would you expose both a trial failure and a failed cleanup?"
      ]
    }
  ],
  "sem": [
    {
      "construct": "asyncio.Semaphore",
      "mechanics": "Shares a permit counter across coroutines so acquisition waits when capacity is exhausted.",
      "failureMode": "Creating one semaphore per job leaves the batch effectively unbounded.",
      "misconception": "A semaphore limits active entrants but does not inherently cap pending tasks.",
      "answer": "I share one gate across the batch to bound active work. For large inputs I also bound how much work can queue ahead.",
      "followUps": [
        "How would you cap concurrency across two separate processes?"
      ]
    }
  ],
  "async": [
    {
      "construct": "async with gate and asyncio.to_thread",
      "mechanics": "Offloads blocking work to a thread while the coroutine holds a permit over its await.",
      "failureMode": "Cancellation can release the permit while the underlying thread continues working.",
      "misconception": "Cancelling the await does not forcibly stop the thread.",
      "answer": "I offload the blocking call to keep the event loop responsive. I enforce the actual timeout inside the runner and track work that survives cancellation.",
      "followUps": [
        "How would you prevent cancelled awaits from letting active work exceed the cap?"
      ]
    }
  ],
  "gather": [
    {
      "construct": "asyncio.gather return_exceptions=True",
      "mechanics": "Returns outcomes in input order, including individual exceptions as result values with this flag.",
      "failureMode": "Treating a truthy exception object as a pass corrupts metrics.",
      "misconception": "Input order is not completion order.",
      "answer": "I pair each result with its original job and explicitly classify exceptions. An exception is not a verifier verdict.",
      "followUps": [
        "When would you choose completion-order iteration instead?"
      ]
    }
  ],
  "report": [
    {
      "construct": "json.loads(report)[\"summary\"]",
      "mechanics": "Parses a JSON document and requires a summary key, but does not validate its origin or contents.",
      "failureMode": "A stale report from a previous run can make an incorrect trial look successful.",
      "misconception": "A syntactically valid document is not necessarily the right report.",
      "answer": "I bind fresh reports to a particular run and validate their contents before scoring. I keep malformed, missing, and wrong-run reports separate from valid failures.",
      "followUps": [
        "How would you catch a report copied from the previous run?"
      ]
    }
  ],
  "reward": [
    {
      "construct": "exit status and expected test count",
      "mechanics": "Requires exit zero and positive trusted expected count matching both total and passed.",
      "failureMode": "A partial or empty suite can look successful if you rely only on a return code.",
      "misconception": "Matching counts do not establish that the intended tests ran.",
      "answer": "I require process success plus trusted evidence that the complete suite passed. I compare test identities separately so the count is not the entire contract.",
      "followUps": [
        "How would a skipped test affect the score and diagnostics?"
      ]
    }
  ],
  "estimate": [
    {
      "construct": "1 - C(n-c,k)/C(n,k)",
      "mechanics": "Subtracts the all-failure subset probability among size-k subsets of n trials containing c successes.",
      "failureMode": "k greater than n makes the denominator zero; correlated samples can undermine extrapolation.",
      "misconception": "This is at-least-one success, not the chance all k succeed.",
      "answer": "I count the complement because all-failure subsets are easier to count. I validate the sample sizes and disclose sampling assumptions before extrapolating to future trials.",
      "followUps": [
        "What does the expression reduce to at k=1?"
      ]
    }
  ],
  "jsonl": [
    {
      "construct": "json.dumps(..., allow_nan=False) plus newline",
      "mechanics": "Serializes one self-contained JSON value per line and refuses nonfinite numeric values.",
      "failureMode": "Unsynchronized writers can corrupt line boundaries, and permissive NaN output can break downstream parsers.",
      "misconception": "JSONL neither redacts data nor guarantees atomic concurrent writes.",
      "answer": "I write one strict JSON object per run through a coordinated writer. Run identity and redaction are part of the record contract.",
      "followUps": [
        "How would you handle a truncated final line after a crash?"
      ]
    }
  ],
  "rubric": [
    {
      "construct": "strict schema with extra=\"forbid\"",
      "mechanics": "Rejects unknown fields and disallows coercion, while the text length bound rejects empty strings.",
      "failureMode": "Without checking evidence separately, a well-formed verdict can still cite incorrect or meaningless evidence.",
      "misconception": "Nonempty evidence is not necessarily truthful; whitespace can meet a plain length check.",
      "answer": "I make the judge output conform to a strict schema. I then verify the evidence rather than treating schema validity as correctness.",
      "followUps": [
        "How would you prevent whitespace-only reasons from passing?"
      ]
    }
  ],
  "swap": [
    {
      "construct": "ab != ba for first-wins labels",
      "mechanics": "Reverses which candidate a first-wins Boolean refers to, so opposite raw labels align to the same winner.",
      "failureMode": "Checking equality on raw labels can mistake always choosing the first position for consistency.",
      "misconception": "The inequality assumes binary decisions without ties.",
      "answer": "I align judgments to candidate IDs before comparing the two orders. If the winner changes, I flag that preference as unreliable.",
      "followUps": [
        "How would you extend the result type to support ties?"
      ]
    }
  ],
  "agreement": [
    {
      "construct": "strict zip and mean equality",
      "mechanics": "Checks that both sequences have equal length while counting position-by-position matches.",
      "failureMode": "Equal-length but misordered inputs can produce a meaningless agreement rate.",
      "misconception": "Strict zip checks count, not task identity.",
      "answer": "I join decisions by task ID before pairing them. Then I verify the overlap is nonempty and compute exact-match agreement.",
      "followUps": [
        "How would duplicate task IDs affect the comparison?"
      ]
    }
  ],
  "chance": [
    {
      "construct": "p*q + (1-p)*(1-q)",
      "mechanics": "Adds the probabilities of two independent judges coinciding on positive and on negative under their respective marginals.",
      "failureMode": "Omitting the negative term understates chance agreement, especially when both judges rarely say yes.",
      "misconception": "Chance agreement is not always one-half.",
      "answer": "I estimate accidental agreement from both class rates. That prevents a majority-label dataset from making raw agreement look stronger than it is.",
      "followUps": [
        "What happens to expected agreement if both judges almost always say negative?"
      ]
    }
  ],
  "kappa": [
    {
      "construct": "(observed - expected) / (1 - expected)",
      "mechanics": "Subtracts chance agreement and normalizes by the remaining headroom.",
      "failureMode": "If expected is one, the denominator is zero even when the two observed sequences agree.",
      "misconception": "Undefined kappa is not the same as zero kappa.",
      "answer": "I report raw agreement and the chance-adjusted value together. When the chance model leaves no headroom, I report kappa as undefined.",
      "followUps": [
        "What could high raw agreement and low kappa reveal about class balance?"
      ]
    }
  ],
  "probe": [
    {
      "construct": "fixed evidence with varied social wording",
      "mechanics": "Compares paired verdicts while changing only the nontechnical framing.",
      "failureMode": "If substantive evidence also changes, a verdict difference no longer isolates presentation sensitivity.",
      "misconception": "One stable pair does not prove general robustness, especially with a stochastic judge.",
      "answer": "I hold the correctness evidence constant and vary only the wording. I compare paired results against normal repeated-run variation.",
      "followUps": [
        "How would you measure that variation on unchanged inputs?"
      ]
    }
  ],
  "hack": [
    {
      "construct": "judge pass requires independent test evidence",
      "mechanics": "Rejects a favorable judgment when a required trusted check has failed.",
      "failureMode": "Judge-only approval can award a pass that contradicts deterministic acceptance criteria.",
      "misconception": "A judge can score subjective qualities but cannot replace required test evidence.",
      "answer": "I make required checks a hard gate. A judge can add information on subjective criteria, not overrule a failed requirement.",
      "followUps": [
        "What outcome should missing evidence receive?"
      ]
    }
  ],
  "tensor": [
    {
      "construct": "labels = ids.clone()",
      "mechanics": "Copies tensor data into separate storage so later edits do not overwrite input token IDs.",
      "failureMode": "Aliasing the IDs can inject the ignore sentinel into the model input and cause embedding lookup errors.",
      "misconception": "Assignment or detach is not a storage copy.",
      "answer": "I clone labels before editing them. The original IDs must remain valid inputs to the model.",
      "followUps": [
        "Why does detach alone not fix the alias?"
      ]
    }
  ],
  "mask": [
    {
      "construct": "labels[~response] = -100",
      "mechanics": "Selects non-response positions by Boolean negation and assigns the configured ignore index.",
      "failureMode": "A flipped or misaligned mask can train on prompt and pad tokens rather than the intended response.",
      "misconception": "Ignoring a label in loss does not remove prompt tokens from model context.",
      "answer": "I keep the prompt as input but remove its labels from the objective. I confirm that assistant tokens remain after excluding padding.",
      "followUps": [
        "How would you test this using a three-token toy example?"
      ]
    }
  ],
  "shift": [
    {
      "construct": "logits[:, :-1, :] and labels[:, 1:]",
      "mechanics": "Aligns the prediction made at timestep t with the target token at t+1.",
      "failureMode": "An unshifted target encourages predicting the current token; a second shift sends supervision too far ahead.",
      "misconception": "Some causal-model APIs shift internally, so manual slicing is not always needed.",
      "answer": "I shift once for a loss I compute manually. I check the model API before supplying externally shifted targets.",
      "followUps": [
        "For A B C, which logits should score C?"
      ]
    }
  ],
  "sft": [
    {
      "construct": "cross_entropy and ignore_index=-100",
      "mechanics": "Merges batch and time into rows, preserves the class axis, and excludes ignored targets from the loss mean.",
      "failureMode": "Flattening the vocabulary axis breaks shape semantics; an all-ignored batch can produce a nonfinite mean.",
      "misconception": "The ignore index is not a vocabulary class, and the loss expects raw logits.",
      "answer": "I provide one raw-logit row per target and verify there are supervised tokens before averaging. Ignored rows contribute neither loss nor the denominator.",
      "followUps": [
        "How would you combine token-level losses from differently sized batches?"
      ]
    }
  ],
  "pairSchema": [
    {
      "construct": "chosen, rejected, finite margin",
      "mechanics": "Requires the text fields and checks the margin is finite and nonnegative.",
      "failureMode": "Inverted labels train toward the rejected answer; pairing unrelated prompts confounds the preference.",
      "misconception": "The schema alone does not guarantee two distinct responses from one prompt.",
      "answer": "I validate field shape early, then verify prompt identity and winner orientation. Both are essential because a valid JSON pair can still be bad supervision.",
      "followUps": [
        "What provenance would make a pair auditable?"
      ]
    }
  ],
  "filter": [
    {
      "construct": "stripped response inequality and margin cutoff",
      "mechanics": "Drops exact equality after outer-whitespace trimming and keeps comparisons meeting a threshold.",
      "failureMode": "Identical pairs offer no contrast; an overly high cutoff can remove hard but useful comparisons.",
      "misconception": "strip does not detect paraphrases, and a high margin is not ground truth.",
      "answer": "I remove exact normalized duplicates and calibrate the cutoff using reviewed pairs. I also monitor how filtering changes which tasks survive.",
      "followUps": [
        "What bias would you look for after raising the threshold?"
      ]
    }
  ],
  "bt": [
    {
      "construct": "-logsigmoid(r_chosen - r_rejected)",
      "mechanics": "Treats the score difference as a preference logit and computes stable negative log likelihood.",
      "failureMode": "Reversing the difference trains the rejected item; separately computing log of tiny rounded probabilities can be unstable.",
      "misconception": "The absolute reward offset is not identified by a loss that uses only differences.",
      "answer": "I put the chosen score first because its relative increase should improve the objective. I use log sigmoid to avoid logging a rounded probability.",
      "followUps": [
        "What happens to the loss if both scores rise by five?"
      ]
    }
  ],
  "logsoftmax": [
    {
      "construct": "log_softmax(..., dim=-1)",
      "mechanics": "Normalizes each timestep over vocabulary with stable log-sum-exp arithmetic.",
      "failureMode": "Normalizing across time makes individual token log probabilities invalid for the intended next-token distribution.",
      "misconception": "Separate softmax then log can be less stable despite mathematical equivalence.",
      "answer": "I normalize along vocabulary because each position predicts one next token. The log representation lets me sum subsequent likelihoods safely.",
      "followUps": [
        "How would you verify one row is normalized?"
      ]
    }
  ],
  "gatherLog": [
    {
      "construct": "gather with unsqueeze(-1) and squeeze(-1)",
      "mechanics": "Uses a valid observed token ID to select one vocabulary value per timestep, then removes only the added axis.",
      "failureMode": "Gathering with -100 ignored labels can raise an index error; generic squeeze can remove meaningful singleton axes.",
      "misconception": "Gather selects the observed ID, not the model's most likely token.",
      "answer": "I gather with unmasked shifted token IDs and apply the response mask afterward. I specify the squeeze axis so the batch and time shape survives.",
      "followUps": [
        "What output shape do you expect from one sequence with one target?"
      ]
    }
  ],
  "sequence": [
    {
      "construct": "masked_fill(..., 0).sum(dim=-1)",
      "mechanics": "Makes masked timestep contributions zero before reducing token log likelihoods over time.",
      "failureMode": "Including prompts or padding changes which event the sequence likelihood describes.",
      "misconception": "A sum of token log probabilities is not an average or an untransformed probability.",
      "answer": "I sum only aligned response token log probabilities. If I normalize by length instead, I say so because that is a different score.",
      "followUps": [
        "What should the pipeline do if the valid response mask is empty?"
      ]
    }
  ],
  "dpoGap": [
    {
      "construct": "beta times differential policy-reference log ratios",
      "mechanics": "Computes the change relative to the fixed reference for both candidates, subtracts those changes, then scales the margin.",
      "failureMode": "Training the reference simultaneously changes the target baseline mid-optimization.",
      "misconception": "DPO is not just increasing the chosen response's standalone likelihood.",
      "answer": "I compare policy gains on chosen versus rejected relative to the frozen reference. Beta scales the already paired difference.",
      "followUps": [
        "What is the margin if the current policy and reference are identical?"
      ]
    }
  ],
  "dpo": [
    {
      "construct": "-logsigmoid(gap).mean()",
      "mechanics": "Converts each already scaled margin to a preference loss and averages over pairs.",
      "failureMode": "Applying beta twice distorts gradients; a reversed margin reinforces the wrong orientation.",
      "misconception": "The objective is not cross entropy on each chosen token independently.",
      "answer": "I feed the reference-adjusted margin into a stable binary loss. Increasing it makes the recorded preference more likely under this objective.",
      "followUps": [
        "What is the loss when that margin is exactly zero?"
      ]
    }
  ],
  "grpo": [
    {
      "construct": "group mean and population standard deviation",
      "mechanics": "Centers and scales rewards per prompt along the rollout axis; retained dimensions allow broadcasting.",
      "failureMode": "Pooling unrelated prompts changes the baseline, while sample variance can be undefined for one rollout.",
      "misconception": "A constant-reward group provides zero relative signal, not a judgment about absolute task quality.",
      "answer": "I normalize within each prompt so runs compete on the same task. I track how often groups are flat because those groups supply no useful relative advantage.",
      "followUps": [
        "How would you interpret a batch with mostly zero advantages?"
      ]
    }
  ],
  "ratio": [
    {
      "construct": "(new_lp - old_lp.detach()).exp()",
      "mechanics": "Recovers the probability ratio from aligned log probabilities and keeps the behavior term fixed to gradients.",
      "failureMode": "Using the wrong action index or model denominator produces a different optimization signal.",
      "misconception": "The denominator is the rollout policy, not an arbitrary frozen reference.",
      "answer": "I compare probabilities for the same sampled actions under the current and stored rollout policies. The rollout log likelihood is a fixed input during the update.",
      "followUps": [
        "When should the ratio equal one?"
      ]
    }
  ],
  "clip": [
    {
      "construct": "minimum of raw and clipped surrogates",
      "mechanics": "Chooses the lower advantage-weighted term before negating the mean, limiting favorable movement beyond the clipping band.",
      "failureMode": "Always replacing the raw term with a clamped one changes learning on unfavorable updates.",
      "misconception": "This clips the surrogate, not the actual policy change or every part of the loss.",
      "answer": "I keep the pessimistic envelope so the clipping behaves correctly for both signs of advantage. I still monitor realized policy drift rather than claiming a hard guarantee.",
      "followUps": [
        "Which term wins when advantage is negative and the ratio is below 1 minus epsilon?"
      ]
    }
  ],
  "prm": [
    {
      "construct": "minimum, product, and last step",
      "mechanics": "Reports a weakest-step score, multiplicative aggregate, and final-only score for the same trajectory.",
      "failureMode": "Final-only scoring can hide earlier failures, while products shrink with length for scores below one.",
      "misconception": "A product is not automatically a calibrated trajectory probability.",
      "answer": "I pick the aggregation rule that reflects the actual contract. If required intermediate steps matter, a lucky final answer cannot stand in for all of them.",
      "followUps": [
        "How do minimum and product compare for one score of 0.9 versus ten such scores?"
      ]
    }
  ]
} satisfies NonNullable<Unit["interviewDefense"]>;
