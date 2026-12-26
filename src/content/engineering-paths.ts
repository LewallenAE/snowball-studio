export const paths = [
  {
    "group": "Post-Training",
    "title": "Model foundations",
    "ids": [
      "01",
      "02",
      "03",
      "04"
    ],
    "scope": "Build and adapt a model before optimizing its policy."
  },
  {
    "group": "Post-Training",
    "title": "Policy gradients",
    "ids": [
      "17",
      "18",
      "19"
    ],
    "scope": "Estimate returns, advantages and policy updates."
  },
  {
    "group": "Post-Training",
    "title": "Supervised learning & preferences",
    "ids": [
      "20",
      "21",
      "22",
      "23"
    ],
    "scope": "Fit demonstrations, distilled outputs and human preferences."
  },
  {
    "group": "Post-Training",
    "title": "Verifiable rewards & agent training",
    "ids": [
      "24",
      "26",
      "27",
      "28"
    ],
    "scope": "Use a supplied environment and reward signal to update a policy."
  },
  {
    "group": "Post-Training",
    "title": "Distributed training",
    "ids": [
      "33",
      "34",
      "35",
      "36"
    ],
    "scope": "Coordinate training workers, gradients and policy versions."
  },
  {
    "group": "Post-Training",
    "title": "Experiment tracking",
    "ids": [
      "41"
    ],
    "scope": "Record training configurations, runs and artifacts."
  },
  {
    "group": "RL Environments & Eval Engineering",
    "title": "Task construction",
    "ids": [
      "09"
    ],
    "scope": "Define the prompt, starting repository, constraints and expected outcome. Check a known-good solution (Oracle) and an unchanged attempt (NOP) on trusted fixtures."
  },
  {
    "group": "RL Environments & Eval Engineering",
    "title": "Sandboxing",
    "ids": [
      "11"
    ],
    "scope": "Run each task in a fresh container or VM. Enforce time, filesystem and network limits before allowing agent actions."
  },
  {
    "group": "RL Environments & Eval Engineering",
    "title": "Verifiers & rewards",
    "ids": [
      "10",
      "12"
    ],
    "scope": "Grade the final state against the task contract. Use deterministic tests where possible and a rubric for outcomes that require judgment."
  },
  {
    "group": "RL Environments & Eval Engineering",
    "title": "Environments",
    "ids": [
      "16",
      "08",
      "25",
      "37",
      "38"
    ],
    "scope": "Wrap the task, isolated runtime and verifier in a reset/step interface. Define observations, actions and termination rules."
  },
  {
    "group": "RL Environments & Eval Engineering",
    "title": "Agent harnesses",
    "ids": [
      "05",
      "06"
    ],
    "scope": "Connect the model to the environment. Manage tool calls, context history, recoverable errors and turn and cost limits."
  },
  {
    "group": "RL Environments & Eval Engineering",
    "title": "Evaluation",
    "ids": [
      "07",
      "13",
      "15"
    ],
    "scope": "Compare the harness against a baseline across repeated trials. Measure pass@k and variance, then trace failures to the agent, grader or runtime."
  },
  {
    "group": "RL Environments & Eval Engineering",
    "title": "Calibration & abstention",
    "ids": [
      "39",
      "40"
    ],
    "scope": "Compare judge confidence with reviewed outcomes. Estimate uncertainty and choose when the agent or grader should defer."
  },
  {
    "group": "RL Environments & Eval Engineering",
    "title": "Datasets",
    "ids": [
      "14"
    ],
    "scope": "Filter verified trajectories and export RLVR, SFT and DPO datasets for post-training. Keep held-out task families separate."
  },
  {
    "group": "RL Environments & Eval Engineering",
    "title": "Rollout Infrastructure",
    "ids": [
      "29",
      "30",
      "31",
      "32",
      "42"
    ],
    "scope": "Scale the verified task loop across parallel containers and asynchronous workers. Keep runs isolated, limit concurrency and trace retries through verification."
  },
  {
    "group": "Project Sprints",
    "title": "Sandboxed Agent Engine",
    "ids": [
      "M1",
      "M2",
      "M3",
      "M4",
      "M5",
      "M6",
      "Capstone"
    ],
    "scope": "Build eval-sandbox-engine over 30 days. Combine the separate skills here and verify each milestone in your own repository."
  }
];
export type Topic = {id:string;title:string;goal:string;rank:number;tasks:{id:string;title:string;action:string;url:string;target:string}[]};
export const topics: Record<string,Topic> = {
  "Capstone":{id:"Capstone",title:"Enterprise RL benchmark",rank:0,goal:"Use the completed engine to compare how different scoring rules rank agents.",tasks:[
    {id:"C1",title:"Enterprise workflow",action:"Build a multi-application environment. Define valid final states and document alternate paths.",target:"",url:""},
    {id:"C2",title:"Scoring comparison",action:"Score the same trials using final outcomes and trajectory evidence. Check reward integrity against alternative valid solutions.",target:"",url:""},
    {id:"C3",title:"Build and verify",action:"Repeat trials across models and report when model rankings change under the two scoring rules.",target:"",url:""}
  ]},
  "10": {
    "id": "10",
    "title": "Prime Intellect Verifiers",
    "goal": "Build single-turn, multi-turn and tool environments. Define rubrics, aggregate rewards and execute rollouts.",
    "rank": 5,
    "tasks": [
      {
        "id": "10.01",
        "title": "Building Environments",
        "action": "Create a Taskset and Task; configure rollout and grading boundaries. Use the current API.",
        "url": "https://docs.primeintellect.ai/verifiers/building-environments",
        "target": ""
      },
      {
        "id": "10.02",
        "title": "verifiers — repository",
        "action": "Run a sample environment; inspect rewards, tools and multi-turn traces.",
        "url": "https://github.com/PrimeIntellect-ai/verifiers",
        "target": ""
      },
      {
        "id": "10.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Multi-turn environment with tested reward functions.",
        "url": "",
        "target": ""
      }
    ]
  },
  "11": {
    "id": "11",
    "title": "Sandbox security",
    "goal": "Apply CPU/memory limits, timeouts, network restrictions, filesystem isolation and least privilege. Review seccomp and gVisor.",
    "rank": 12,
    "tasks": [
      {
        "id": "11.01",
        "title": "Resource constraints",
        "action": "Set CPU and memory limits and verify they are enforced.",
        "url": "https://docs.docker.com/engine/containers/resource_constraints/",
        "target": ""
      },
      {
        "id": "11.02",
        "title": "Seccomp security profiles for Docker",
        "action": "Use the default profile; understand restricted system calls.",
        "url": "https://docs.docker.com/engine/security/seccomp/",
        "target": ""
      },
      {
        "id": "11.03",
        "title": "What is gVisor?",
        "action": "Read the isolation architecture; compare with ordinary Docker.",
        "url": "https://gvisor.dev/docs/architecture_guide/intro/",
        "target": ""
      },
      {
        "id": "11.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Isolated runtime with a separately protected verifier.",
        "url": "",
        "target": ""
      }
    ]
  },
  "12": {
    "id": "12",
    "title": "Verifier testing",
    "goal": "Use parametrized pytest cases: correct, alternative correct, partial, malformed, boundary and reward-manipulation attempts.",
    "rank": 6,
    "tasks": [
      {
        "id": "12.01",
        "title": "How to parametrize fixtures and test functions",
        "action": "Use pytest.mark.parametrize for correct, incorrect and adversarial cases.",
        "url": "https://docs.pytest.org/en/stable/how-to/parametrize.html",
        "target": ""
      },
      {
        "id": "12.02",
        "title": "Check state changes and judge behavior",
        "action": "Compare the final state with the allowed changes. Test a different valid solution and a shortcut that changes an unrelated record. For subjective criteria, score both with a rubric and retain the judge’s evidence.",
        "url": "",
        "target": ""
      },
      {
        "id": "12.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Regression suite that detects false passes and false failures.",
        "url": "",
        "target": ""
      }
    ]
  },
  "13": {
    "id": "13",
    "title": "Statistical evaluation",
    "goal": "Use metrics and evaluation sets; implement pass@k, repeated trials, uncertainty intervals, variance and failed-run handling.",
    "rank": 7,
    "tasks": [
      {
        "id": "13.01",
        "title": "Metrics",
        "action": "Compute accuracy and other appropriate metrics; inspect repeated trials.",
        "url": "https://inspect.aisi.org.uk/metrics.html",
        "target": ""
      },
      {
        "id": "13.02",
        "title": "Evaluation Sets",
        "action": "Run a repeatable evaluation set; recover interrupted runs and retain logs.",
        "url": "https://inspect.aisi.org.uk/eval-sets.html",
        "target": ""
      },
      {
        "id": "13.03",
        "title": "Evaluation statistics — implementation exercise",
        "action": "Implement repeated-trial variance, bootstrap confidence intervals and pass@k where applicable.",
        "url": "https://inspect.aisi.org.uk/metrics.html",
        "target": ""
      },
      {
        "id": "13.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Reproducible comparison with uncertainty estimates.",
        "url": "",
        "target": ""
      }
    ]
  },
  "14": {
    "id": "14",
    "title": "Dataset engineering",
    "goal": "Generate, validate, filter, deduplicate and version examples. Split by task family to avoid train/eval leakage.",
    "rank": 13,
    "tasks": [
      {
        "id": "14.01",
        "title": "Chapter 5 › What if my dataset isn't on the Hub?",
        "action": "Load local JSON/CSV data.",
        "url": "https://huggingface.co/learn/llm-course/chapter5/2",
        "target": ""
      },
      {
        "id": "14.02",
        "title": "Chapter 5 › Time to slice and dice",
        "action": "Select, filter, map and split data.",
        "url": "https://huggingface.co/learn/llm-course/chapter5/3",
        "target": ""
      },
      {
        "id": "14.03",
        "title": "Chapter 5 › Big data? 🤗 Datasets to the rescue!",
        "action": "Use streaming or memory-aware loading.",
        "url": "https://huggingface.co/learn/llm-course/chapter5/4",
        "target": ""
      },
      {
        "id": "14.04",
        "title": "Chapter 5 › Creating your own dataset",
        "action": "Create a dataset from original task records.",
        "url": "https://huggingface.co/learn/llm-course/chapter5/5",
        "target": ""
      },
      {
        "id": "14.05",
        "title": "Process",
        "action": "Apply map/filter and split by task family; deduplicate before splitting.",
        "url": "https://huggingface.co/docs/datasets/process",
        "target": ""
      },
      {
        "id": "14.06",
        "title": "Filter RLVR rollouts",
        "action": "Join each rollout to its task, verifier version, reward and termination reason. Quarantine missing or disputed scores and runtime failures. Preserve verified zero rewards as valid negative outcomes.",
        "url": "",
        "target": ""
      },
      {
        "id": "14.07",
        "title": "Prepare SFT traces",
        "action": "Select successful, reviewed training trajectories. Preserve message order and tool results, mark assistant turns for loss and remove private grader context. Validate one trace by replaying its actions.",
        "url": "",
        "target": ""
      },
      {
        "id": "14.08",
        "title": "Build DPO preference pairs",
        "action": "Pair two responses to the same prompt and initial state. Store the shared prompt, chosen response, rejected response and preference rationale. Exclude ties, invalid runs and held-out families.",
        "url": "",
        "target": ""
      },
      {
        "id": "14.09",
        "title": "Publish the dataset manifest",
        "action": "Write versioned JSONL shards for each format and split. Record schema versions, row counts, checksums and source run IDs. Load one shard per format and verify that no task family crosses splits before handing the manifest to post-training.",
        "url": "",
        "target": ""
      },
      {
        "id": "14.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Demonstrate separate RLVR, SFT and DPO exports, disjoint task families and a manifest that reproduces each split.",
        "url": "",
        "target": ""
      }
    ]
  },
  "15": {
    "id": "15",
    "title": "Scoring workflow",
    "goal": "Compare deterministic scores, LLM judges and human-reviewed ground truth. Measure agreement and categorize failures.",
    "rank": 8,
    "tasks": [
      {
        "id": "15.01",
        "title": "Scoring Workflow",
        "action": "Score existing logs; compare deterministic scores and judge labels.",
        "url": "https://inspect.aisi.org.uk/scoring-workflow.html",
        "target": ""
      },
      {
        "id": "15.02",
        "title": "Attribute a failed trial",
        "action": "Replay one failure with the same initial state. Check the sandbox exit status and verifier output before labeling an agent error. Report infrastructure and grader errors as unscored and keep an unknown category.",
        "url": "",
        "target": ""
      },
      {
        "id": "15.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Judge validation and agent/verifier/infra failure taxonomy.",
        "url": "",
        "target": ""
      }
    ]
  },
  "16": {
    "id": "16",
    "title": "Gymnasium custom environments",
    "goal": "Follow environment creation tutorial; implement transitions, seeding, reset, termination vs truncation.",
    "rank": 0,
    "tasks": [
      {
        "id": "16.01",
        "title": "Create a Custom Environment",
        "action": "Implement reset and step; use seeded randomness and distinguish termination/truncation.",
        "url": "https://gymnasium.farama.org/tutorials/gymnasium_basics/environment_creation/",
        "target": ""
      },
      {
        "id": "16.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Run a deterministic custom environment through episodes.",
        "url": "",
        "target": ""
      }
    ]
  },
  "17": {
    "id": "17",
    "title": "REINFORCE / policy gradients",
    "goal": "Run the provided policy-gradient implementation; change reward and learning rate; inspect updates.",
    "rank": 0,
    "tasks": [
      {
        "id": "17.01",
        "title": "Unit 4 › Introduction",
        "action": "Read the policy-gradient overview; skip proof-heavy material.",
        "url": "https://huggingface.co/learn/deep-rl-course/unit4/introduction",
        "target": ""
      },
      {
        "id": "17.02",
        "title": "Unit 4 › Hands-on",
        "action": "Run REINFORCE and modify a reward or learning-rate setting.",
        "url": "https://huggingface.co/learn/deep-rl-course/unit4/hands-on",
        "target": ""
      },
      {
        "id": "17.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Working REINFORCE run with a short experiment log.",
        "url": "",
        "target": ""
      }
    ]
  },
  "18": {
    "id": "18",
    "title": "Actor-critic",
    "goal": "Study and implement value estimates, critics, advantage and variance reduction using supplied examples.",
    "rank": 0,
    "tasks": [
      {
        "id": "18.01",
        "title": "Unit 6 › Introduction",
        "action": "Read the actor-critic unit; focus on value estimates and advantages.",
        "url": "https://huggingface.co/learn/deep-rl-course/unit6/introduction",
        "target": ""
      },
      {
        "id": "18.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Explain and inspect actor/critic losses and advantages.",
        "url": "",
        "target": ""
      }
    ]
  },
  "19": {
    "id": "19",
    "title": "PPO & GAE",
    "goal": "Run CleanRL PPO; inspect probability ratios, clipping, entropy, GAE and policy stability.",
    "rank": 0,
    "tasks": [
      {
        "id": "19.01",
        "title": "Unit 8 › Introduction",
        "action": "Understand PPO clipping, ratios, advantage estimates and entropy.",
        "url": "https://huggingface.co/learn/deep-rl-course/unit8/introduction",
        "target": ""
      },
      {
        "id": "19.02",
        "title": "Unit 8 › Hands-on with CleanRL",
        "action": "Run the PPO implementation; alter clipping or reward and compare results.",
        "url": "https://huggingface.co/learn/deep-rl-course/unit8/hands-on-cleanrl",
        "target": ""
      },
      {
        "id": "19.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Modify PPO reward/settings and compare learning curves.",
        "url": "",
        "target": ""
      }
    ]
  },
  "20": {
    "id": "20",
    "title": "Supervised fine-tuning (SFT)",
    "goal": "Complete Training Agents Unit 2 and SFTTrainer examples. Format trajectories, apply assistant/completion masks, checkpoint.",
    "rank": 0,
    "tasks": [
      {
        "id": "20.01",
        "title": "Chapter 11 › Fine-Tuning with SFTTrainer",
        "action": "Run the small-model example.",
        "url": "https://huggingface.co/learn/llm-course/chapter11/3",
        "target": ""
      },
      {
        "id": "20.02",
        "title": "Unit 2 › Introduction",
        "action": "Read the SFT workflow.",
        "url": "https://huggingface.co/learn/training-agents-course/unit2/introduction",
        "target": ""
      },
      {
        "id": "20.03",
        "title": "Unit 2 › Learning from traces",
        "action": "Generate or inspect successful teacher trajectories.",
        "url": "https://huggingface.co/learn/training-agents-course/unit2/learning-from-traces",
        "target": ""
      },
      {
        "id": "20.04",
        "title": "Unit 2 › Trace datasets",
        "action": "Format trace examples for training.",
        "url": "https://huggingface.co/learn/training-agents-course/unit2/trace-datasets",
        "target": ""
      },
      {
        "id": "20.05",
        "title": "Unit 2 › Training only on the assistant turns",
        "action": "Inspect completion masking and loss labels.",
        "url": "https://huggingface.co/learn/training-agents-course/unit2/completion-only-loss",
        "target": ""
      },
      {
        "id": "20.06",
        "title": "Unit 2 › Hands-on: SFT on agent traces",
        "action": "Run the fine-tuning job on a small model.",
        "url": "https://huggingface.co/learn/training-agents-course/unit2/hands-on",
        "target": ""
      },
      {
        "id": "20.07",
        "title": "Unit 2 › Evaluate against the baseline",
        "action": "Compare held-out performance with the base model.",
        "url": "https://huggingface.co/learn/training-agents-course/unit2/evaluate",
        "target": ""
      },
      {
        "id": "20.08",
        "title": "SFT Trainer",
        "action": "Use your own training dataset and save the resulting adapter or checkpoint.",
        "url": "https://huggingface.co/docs/trl/sft_trainer",
        "target": ""
      },
      {
        "id": "20.09",
        "title": "Chapter 11 › Evaluation",
        "action": "Compare fine-tuned model with its original baseline.",
        "url": "https://huggingface.co/learn/llm-course/chapter11/5",
        "target": ""
      },
      {
        "id": "20.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Fine-tune a small model on successful agent traces.",
        "url": "",
        "target": ""
      }
    ]
  },
  "21": {
    "id": "21",
    "title": "Knowledge distillation",
    "goal": "Use Class 2 workshop/scripts; compare teacher/student, off-policy/on-policy and token-level supervision.",
    "rank": 0,
    "tasks": [
      {
        "id": "21.01",
        "title": "2. Distillation",
        "action": "Use the workshop recording and associated scripts; understand teacher/student and on-/off-policy distillation.",
        "url": "https://huggingface.co/blog/huggingface/train-agents#2-distillation",
        "target": ""
      },
      {
        "id": "21.02",
        "title": "Distillation Trainer",
        "action": "Run a small distillation example with compatible teacher/student models.",
        "url": "https://huggingface.co/docs/trl/main/distillation_trainer",
        "target": ""
      },
      {
        "id": "21.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Distill teacher behavior into a smaller model.",
        "url": "",
        "target": ""
      }
    ]
  },
  "22": {
    "id": "22",
    "title": "Reward models & RLHF",
    "goal": "Complete RewardTrainer section; prepare chosen/rejected responses and train a learned reward model. Compare to deterministic rewards.",
    "rank": 0,
    "tasks": [
      {
        "id": "22.01",
        "title": "Quickstart › Reward Modeling",
        "action": "Run RewardTrainer using chosen/rejected responses.",
        "url": "https://huggingface.co/docs/trl/en/quickstart",
        "target": ""
      },
      {
        "id": "22.02",
        "title": "Reward Trainer",
        "action": "Format preference data; test the reward model on held-out examples.",
        "url": "https://huggingface.co/docs/trl/reward_trainer",
        "target": ""
      },
      {
        "id": "22.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Train and test a preference reward model.",
        "url": "",
        "target": ""
      }
    ]
  },
  "23": {
    "id": "23",
    "title": "Direct preference optimization (DPO)",
    "goal": "Prepare preference pairs; run DPOTrainer and inspect reference-policy behavior and evaluation.",
    "rank": 0,
    "tasks": [
      {
        "id": "23.01",
        "title": "DPO Trainer",
        "action": "Run DPO on chosen/rejected pairs; compare against original model.",
        "url": "https://huggingface.co/docs/trl/dpo_trainer",
        "target": ""
      },
      {
        "id": "23.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Train a DPO adapter; measure held-out results.",
        "url": "",
        "target": ""
      }
    ]
  },
  "24": {
    "id": "24",
    "title": "GRPO & RLVR",
    "goal": "Use Class 3 workshop and GRPOTrainer. Inspect grouped generations, relative advantages, reward normalization and collapse.",
    "rank": 0,
    "tasks": [
      {
        "id": "24.01",
        "title": "Chapter 12 › Reinforcement Learning on LLMs",
        "action": "Read the LLM RL workflow.",
        "url": "https://huggingface.co/learn/llm-course/chapter12/2",
        "target": ""
      },
      {
        "id": "24.02",
        "title": "Chapter 12 › Advanced Understanding of GRPO in DeepSeekMath",
        "action": "Focus on grouped rewards, advantages and ratios; skip proof derivations.",
        "url": "https://huggingface.co/learn/llm-course/chapter12/3b",
        "target": ""
      },
      {
        "id": "24.03",
        "title": "Chapter 12 › Implementing GRPO in TRL",
        "action": "Inspect GRPOConfig and reward functions.",
        "url": "https://huggingface.co/learn/llm-course/chapter12/4",
        "target": ""
      },
      {
        "id": "24.04",
        "title": "Chapter 12 › Practical Exercise to Fine-tune a model with GRPO",
        "action": "Run the provided exercise on a small model.",
        "url": "https://huggingface.co/learn/llm-course/chapter12/5",
        "target": ""
      },
      {
        "id": "24.05",
        "title": "3. Reinforcement learning (RL)",
        "action": "Run the workshop code; compare reward and evaluation curves.",
        "url": "https://huggingface.co/blog/huggingface/train-agents#3-reinforcement-learning-rl",
        "target": ""
      },
      {
        "id": "24.06",
        "title": "GRPO Trainer",
        "action": "Replace the example reward with an original verifiable task reward.",
        "url": "https://huggingface.co/docs/trl/grpo_trainer",
        "target": ""
      },
      {
        "id": "24.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Train using a custom deterministic reward; compare baseline/SFT/DPO/GRPO.",
        "url": "",
        "target": ""
      }
    ]
  },
  "25": {
    "id": "25",
    "title": "RL environment workshop",
    "goal": "Work through Class 4 code: transition from standalone reward functions to stateful environments.",
    "rank": 0,
    "tasks": [
      {
        "id": "25.01",
        "title": "4. RL environments",
        "action": "Use the workshop recording and code to connect reward functions to stateful environments.",
        "url": "https://huggingface.co/blog/huggingface/train-agents#4-rl-environments",
        "target": ""
      },
      {
        "id": "25.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Run a workshop environment with multiple actions.",
        "url": "",
        "target": ""
      }
    ]
  },
  "26": {
    "id": "26",
    "title": "TRL + OpenEnv",
    "goal": "Connect stateful environments to the trainer; practice environment_factory, rollout_func and custom rewards as supported by your installed version.",
    "rank": 0,
    "tasks": [
      {
        "id": "26.01",
        "title": "OpenEnv",
        "action": "Follow integration examples; connect a stateful tool environment to TRL.",
        "url": "https://huggingface.co/docs/trl/openenv",
        "target": ""
      },
      {
        "id": "26.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Execute multi-turn environment rollouts during training.",
        "url": "",
        "target": ""
      }
    ]
  },
  "27": {
    "id": "27",
    "title": "Advanced OpenEnv training",
    "goal": "Complete Collect Rollouts for SFT; Train a Reasoning Model; White-Box BrowserGym; Black-Box Harbor; Evaluate Claude Code.",
    "rank": 14,
    "tasks": [
      {
        "id": "27.01",
        "title": "Collect Rollouts for SFT",
        "action": "Collect and filter successful trajectories for SFT.",
        "url": "https://huggingface.co/docs/openenv/tutorials/sft-warmup",
        "target": ""
      },
      {
        "id": "27.02",
        "title": "Train a Reasoning Model",
        "action": "Run the end-to-end environment and trainer example.",
        "url": "https://huggingface.co/docs/openenv/tutorials/end-to-end-walkthrough",
        "target": ""
      },
      {
        "id": "27.03",
        "title": "White-Box: Train a Web Agent on BrowserGym",
        "action": "Train using the trainer-controlled agent loop.",
        "url": "https://huggingface.co/docs/openenv/tutorials/browsergym-harness",
        "target": ""
      },
      {
        "id": "27.04",
        "title": "Black-Box: Train Real Agents with Harbor",
        "action": "Integrate a pre-existing harness into training.",
        "url": "https://huggingface.co/docs/openenv/tutorials/harbor-harness",
        "target": ""
      },
      {
        "id": "27.05",
        "title": "Evaluate Claude Code in an Environment",
        "action": "Evaluate a black-box harness with environment rewards; note credentials/compute requirements.",
        "url": "https://huggingface.co/docs/openenv/tutorials/claude-code-harness",
        "target": ""
      },
      {
        "id": "27.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Run both trainer-controlled and existing agent harnesses.",
        "url": "",
        "target": ""
      }
    ]
  },
  "28": {
    "id": "28",
    "title": "Verifiers training",
    "goal": "Connect your environment to a trainer. Compare sparse, partial, process, gated, penalty and efficiency rewards; test reward hacking.",
    "rank": 15,
    "tasks": [
      {
        "id": "28.01",
        "title": "Training",
        "action": "Read the Training with prime-rl section; if page has moved, use the PRIME-RL repository below.",
        "url": "https://docs.primeintellect.ai/verifiers/training",
        "target": ""
      },
      {
        "id": "28.02",
        "title": "prime-rl — repository",
        "action": "Configure a custom Verifiers environment in the training configuration; run a small job if compute is available.",
        "url": "https://github.com/PrimeIntellect-ai/prime-rl",
        "target": ""
      },
      {
        "id": "28.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Train a multi-turn agent and compare reward strategies on held-out tasks.",
        "url": "",
        "target": ""
      }
    ]
  },
  "29": {
    "id": "29",
    "title": "Async execution & durable jobs",
    "goal": "Implement asyncio tasks, queues, backpressure, cancellation and PostgreSQL SKIP LOCKED leasing.",
    "rank": 16,
    "tasks": [
      {
        "id": "29.01",
        "title": "Coroutines and Tasks",
        "action": "Use TaskGroup, cancellation, timeout and gather for concurrent rollouts.",
        "url": "https://docs.python.org/3/library/asyncio-task.html",
        "target": ""
      },
      {
        "id": "29.02",
        "title": "Queues",
        "action": "Implement a bounded queue and worker pool with backpressure.",
        "url": "https://docs.python.org/3/library/asyncio-queue.html",
        "target": ""
      },
      {
        "id": "29.03",
        "title": "SELECT",
        "action": "Implement atomic job leasing with FOR UPDATE SKIP LOCKED and transaction boundaries.",
        "url": "https://www.postgresql.org/docs/current/sql-select.html",
        "target": ""
      },
      {
        "id": "29.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Worker pool with durable jobs, retries and concurrency limits.",
        "url": "",
        "target": ""
      }
    ]
  },
  "30": {
    "id": "30",
    "title": "Distributed reliability",
    "goal": "Implement timeouts, retry backoff with jitter, idempotency, deduplication and worker recovery.",
    "rank": 17,
    "tasks": [
      {
        "id": "30.01",
        "title": "Timeouts, retries, and backoff with jitter",
        "action": "Implement bounded exponential backoff with jitter; classify retryable failures.",
        "url": "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/",
        "target": ""
      },
      {
        "id": "30.02",
        "title": "Making retries safe with idempotent APIs",
        "action": "Use stable request IDs and deduplication to avoid duplicate side effects.",
        "url": "https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/",
        "target": ""
      },
      {
        "id": "30.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Fault-injection test: recover work without duplicate side effects.",
        "url": "",
        "target": ""
      }
    ]
  },
  "31": {
    "id": "31",
    "title": "vLLM inference",
    "goal": "Serve an open-weight model; study continuous batching, KV cache, PagedAttention and GPU memory; benchmark concurrency.",
    "rank": 0,
    "tasks": [
      {
        "id": "31.01",
        "title": "Quickstart",
        "action": "Start a vLLM server and send requests to it.",
        "url": "https://docs.vllm.ai/en/latest/getting_started/quickstart/",
        "target": ""
      },
      {
        "id": "31.02",
        "title": "Optimized Inference Deployment",
        "action": "Read and run the deployment example; compare throughput vs latency.",
        "url": "https://huggingface.co/learn/llm-course/chapter2/8",
        "target": ""
      },
      {
        "id": "31.03",
        "title": "vLLM documentation",
        "action": "Use serving and benchmarking examples; inspect batching and KV-cache usage.",
        "url": "https://docs.vllm.ai/en/latest/",
        "target": ""
      },
      {
        "id": "31.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Report throughput, latency and memory under load.",
        "url": "",
        "target": ""
      }
    ]
  },
  "32": {
    "id": "32",
    "title": "Ray distributed execution",
    "goal": "Practice tasks, actors, placement groups, CPU/GPU scheduling and fault recovery.",
    "rank": 0,
    "tasks": [
      {
        "id": "32.01",
        "title": "Key Concepts",
        "action": "Run remote tasks and inspect object references.",
        "url": "https://docs.ray.io/en/latest/core/key-concepts.html",
        "target": ""
      },
      {
        "id": "32.02",
        "title": "Ray Actors",
        "action": "Create stateful rollout workers.",
        "url": "https://docs.ray.io/en/latest/ray-core/actors.html",
        "target": ""
      },
      {
        "id": "32.03",
        "title": "Placement Groups",
        "action": "Reserve resources for workers and trainers.",
        "url": "https://docs.ray.io/en/latest/ray-core/scheduling/placement-group.html",
        "target": ""
      },
      {
        "id": "32.04",
        "title": "Actor Fault Tolerance",
        "action": "Kill a worker and verify safe recovery.",
        "url": "https://docs.ray.io/en/latest/ray-core/fault-tolerance/actors.html",
        "target": ""
      },
      {
        "id": "32.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Run distributed rollout workers and recover a failed actor.",
        "url": "",
        "target": ""
      }
    ]
  },
  "33": {
    "id": "33",
    "title": "Accelerate distributed training",
    "goal": "Use mixed precision, gradient accumulation and distributed launch; study FSDP and DeepSpeed integration.",
    "rank": 0,
    "tasks": [
      {
        "id": "33.01",
        "title": "Quicktour",
        "action": "Adapt the training loop with Accelerator; run mixed precision or gradient accumulation.",
        "url": "https://huggingface.co/docs/accelerate/quicktour",
        "target": ""
      },
      {
        "id": "33.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Run a training job with Accelerate; record memory/throughput.",
        "url": "",
        "target": ""
      }
    ]
  },
  "34": {
    "id": "34",
    "title": "Asynchronous GRPO",
    "goal": "Follow AsyncGRPOTrainer and harness workshop. Separate inference/training; inspect weight sync, stale rollouts and backpressure.",
    "rank": 0,
    "tasks": [
      {
        "id": "34.01",
        "title": "Asynchronous GRPO",
        "action": "Run or inspect the async trainer; understand rollout/training overlap and policy staleness.",
        "url": "https://huggingface.co/docs/trl/async_grpo_trainer",
        "target": ""
      },
      {
        "id": "34.02",
        "title": "5. Harnesses and scale",
        "action": "Follow the workshop code and compare synchronous and asynchronous execution.",
        "url": "https://huggingface.co/blog/huggingface/train-agents#5-harnesses-and-scale",
        "target": ""
      },
      {
        "id": "34.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Run asynchronous rollout generation and policy updates.",
        "url": "",
        "target": ""
      }
    ]
  },
  "35": {
    "id": "35",
    "title": "PRIME-RL",
    "goal": "Use quickstart; trace orchestrator, inference server, trainer, environment integration and asynchronous semantics.",
    "rank": 0,
    "tasks": [
      {
        "id": "35.01",
        "title": "prime-rl — repository",
        "action": "Run the README quickstart; inspect trainer, orchestrator and inference roles. Track version synchronization.",
        "url": "https://github.com/PrimeIntellect-ai/prime-rl",
        "target": ""
      },
      {
        "id": "35.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Run a small training job; document the component interactions.",
        "url": "",
        "target": ""
      }
    ]
  },
  "36": {
    "id": "36",
    "title": "verl distributed RL",
    "goal": "Follow PPO quickstart and GRPO examples; inspect reward managers, distributed training and async execution.",
    "rank": 0,
    "tasks": [
      {
        "id": "36.01",
        "title": "verl documentation",
        "action": "Use the published Quickstart / PPO or GRPO example. Inspect reward manager and distributed trainer configuration.",
        "url": "https://verl.readthedocs.io/en/latest/",
        "target": ""
      },
      {
        "id": "36.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Run or configure a distributed trainer and compare architecture with PRIME-RL.",
        "url": "",
        "target": ""
      }
    ]
  },
  "37": {
    "id": "37",
    "title": "Enterprise simulation (τ-Bench)",
    "goal": "Study simulated customers, domain policies, tools, enterprise database state and verification. Create an original synthetic domain.",
    "rank": 9,
    "tasks": [
      {
        "id": "37.01",
        "title": "tau2-bench — repository",
        "action": "Run a sample benchmark and inspect the user, tools and database state.",
        "url": "https://github.com/sierra-research/tau2-bench",
        "target": ""
      },
      {
        "id": "37.02",
        "title": "Domain implementation guide",
        "action": "Follow the guide to create an original synthetic domain and verify state changes.",
        "url": "https://github.com/sierra-research/tau2-bench/blob/main/src/tau2/domains/README.md",
        "target": ""
      },
      {
        "id": "37.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Enterprise workflow with deterministic final-state verification.",
        "url": "",
        "target": ""
      }
    ]
  },
  "38": {
    "id": "38",
    "title": "BrowserGym computer use",
    "goal": "Run examples; learn browser observations, action spaces, navigation and verification.",
    "rank": 10,
    "tasks": [
      {
        "id": "38.01",
        "title": "BrowserGym — repository",
        "action": "Run the README example; inspect observation and action schemas and task success.",
        "url": "https://github.com/ServiceNow/BrowserGym",
        "target": ""
      },
      {
        "id": "38.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Agent completes a workflow in a simulated browser application.",
        "url": "",
        "target": ""
      }
    ]
  },
  "39": {
    "id": "39",
    "title": "Probability calibration",
    "goal": "Fit and compare calibration methods; reliability diagrams, Brier score, sigmoid/isotonic and temperature scaling where appropriate.",
    "rank": 0,
    "tasks": [
      {
        "id": "39.01",
        "title": "Probability calibration",
        "action": "Learn reliability diagrams, Brier score, sigmoid and isotonic calibration.",
        "url": "https://scikit-learn.org/stable/modules/calibration.html",
        "target": ""
      },
      {
        "id": "39.02",
        "title": "Probability Calibration examples",
        "action": "Run example; plot reliability curves before and after calibration on a held-out set.",
        "url": "https://scikit-learn.org/stable/auto_examples/calibration/plot_calibration.html",
        "target": ""
      },
      {
        "id": "39.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Before/after calibration metrics and reliability plots.",
        "url": "",
        "target": ""
      }
    ]
  },
  "40": {
    "id": "40",
    "title": "Selective prediction / abstention",
    "goal": "Implement confidence thresholds, risk-coverage curves and escalation. Compare costs of incorrect actions vs human review.",
    "rank": 0,
    "tasks": [
      {
        "id": "40.01",
        "title": "Calibration and selective prediction",
        "action": "Read the available module; implement risk-coverage curves and an abstention threshold.",
        "url": "https://project-delphi.github.io/nlp-llms/modules/11-calibration.html",
        "target": ""
      },
      {
        "id": "40.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Agent chooses execute/abstain/escalate; report risk and coverage.",
        "url": "",
        "target": ""
      }
    ]
  },
  "41": {
    "id": "41",
    "title": "Experiment tracking",
    "goal": "Use W&B to record configs, losses, rewards, KL, gradients, checkpoints, seeds and model comparisons throughout the sprint.",
    "rank": 0,
    "tasks": [
      {
        "id": "41.01",
        "title": "Quickstart",
        "action": "Log loss, reward, KL where applicable, hyperparameters and checkpoints.",
        "url": "https://docs.wandb.ai/models/quickstart",
        "target": ""
      },
      {
        "id": "41.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Reproducible run history and comparable experiment metrics.",
        "url": "",
        "target": ""
      }
    ]
  },
  "42": {
    "id": "42",
    "title": "Infrastructure observability",
    "goal": "Instrument distributed traces, queue depth, latency, failures and sandbox lifecycle with OpenTelemetry throughout the sprint.",
    "rank": 18,
    "tasks": [
      {
        "id": "42.01",
        "title": "Getting started",
        "action": "Instrument a Python service and export traces.",
        "url": "https://opentelemetry.io/docs/languages/python/getting-started/",
        "target": ""
      },
      {
        "id": "42.02",
        "title": "Manual instrumentation",
        "action": "Add spans for rollout, tool calls, verifier and worker failures; attach IDs.",
        "url": "https://opentelemetry.io/docs/languages/python/instrumentation/",
        "target": ""
      },
      {
        "id": "42.03",
        "title": "Verify the parallel rollout loop",
        "action": "Run a fixed batch of seeded tasks with a scripted agent, first serially and then with bounded async workers in separate containers. Compare final states and verifier scores by task ID. Interrupt one worker and confirm its retry produces one result, leaves no containers behind and appears in the trace. Record throughput and peak concurrency.",
        "url": "",
        "target": ""
      },
      {
        "id": "42.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Trace an end-to-end rollout; diagnose injected failure.",
        "url": "",
        "target": ""
      }
    ]
  },
  "01": {
    "id": "01",
    "title": "PyTorch training basics",
    "goal": "Complete tensors, datasets, DataLoaders, autograd, optimization loops, saving/loading models.",
    "rank": 0,
    "tasks": [
      {
        "id": "01.01",
        "title": "Quickstart",
        "action": "Run the end-to-end example once.",
        "url": "https://docs.pytorch.org/tutorials/beginner/basics/quickstart_tutorial.html",
        "target": ""
      },
      {
        "id": "01.02",
        "title": "Tensors",
        "action": "Create, reshape, index and move tensors between devices.",
        "url": "https://docs.pytorch.org/tutorials/beginner/basics/tensorqs_tutorial.html",
        "target": ""
      },
      {
        "id": "01.03",
        "title": "Datasets & DataLoaders",
        "action": "Create a dataset and iterate through batches.",
        "url": "https://docs.pytorch.org/tutorials/beginner/basics/data_tutorial.html",
        "target": ""
      },
      {
        "id": "01.04",
        "title": "Transforms",
        "action": "Run the transform examples; understand input preprocessing.",
        "url": "https://docs.pytorch.org/tutorials/beginner/basics/transforms_tutorial.html",
        "target": ""
      },
      {
        "id": "01.05",
        "title": "Build the Neural Network",
        "action": "Create an nn.Module and inspect its parameters.",
        "url": "https://docs.pytorch.org/tutorials/beginner/basics/buildmodel_tutorial.html",
        "target": ""
      },
      {
        "id": "01.06",
        "title": "Automatic Differentiation with torch.autograd",
        "action": "Run backward() and inspect gradients.",
        "url": "https://docs.pytorch.org/tutorials/beginner/basics/autogradqs_tutorial.html",
        "target": ""
      },
      {
        "id": "01.07",
        "title": "Optimizing Model Parameters",
        "action": "Run the train/test loop; change learning rate.",
        "url": "https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html",
        "target": ""
      },
      {
        "id": "01.08",
        "title": "Save and Load the Model",
        "action": "Save weights and reload them for inference.",
        "url": "https://docs.pytorch.org/tutorials/beginner/basics/saveloadrun_tutorial.html",
        "target": ""
      },
      {
        "id": "01.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Run a training loop; save and reload a checkpoint.",
        "url": "",
        "target": ""
      }
    ]
  },
  "02": {
    "id": "02",
    "title": "Transformers & tokenization",
    "goal": "Use LLM Course chapters 1–3 and 6. Focus on inference, tokenization, fine-tuning, logits and log probabilities; skip unrelated NLP.",
    "rank": 0,
    "tasks": [
      {
        "id": "02.01",
        "title": "Chapter 1 › Transformers, what can they do?",
        "action": "Run the pipeline examples.",
        "url": "https://huggingface.co/learn/llm-course/chapter1/3",
        "target": ""
      },
      {
        "id": "02.02",
        "title": "Chapter 1 › How do Transformers work?",
        "action": "Read the explanation of attention and transformer structure; no derivations.",
        "url": "https://huggingface.co/learn/llm-course/chapter1/4",
        "target": ""
      },
      {
        "id": "02.03",
        "title": "Chapter 1 › How 🤗 Transformers solve tasks",
        "action": "Distinguish pretraining, fine-tuning and inference.",
        "url": "https://huggingface.co/learn/llm-course/chapter1/5",
        "target": ""
      },
      {
        "id": "02.04",
        "title": "Chapter 1 › Transformer Architectures",
        "action": "Identify decoder-only vs encoder and encoder-decoder models.",
        "url": "https://huggingface.co/learn/llm-course/chapter1/6",
        "target": ""
      },
      {
        "id": "02.05",
        "title": "Chapter 1 › Inference with LLMs",
        "action": "Run the generation examples.",
        "url": "https://huggingface.co/learn/llm-course/chapter1/8",
        "target": ""
      },
      {
        "id": "02.06",
        "title": "Chapter 2 › Behind the pipeline",
        "action": "Reproduce tokenization → model → postprocessing; inspect logits.",
        "url": "https://huggingface.co/learn/llm-course/chapter2/2",
        "target": ""
      },
      {
        "id": "02.07",
        "title": "Chapter 2 › Models",
        "action": "Load and save a pretrained model.",
        "url": "https://huggingface.co/learn/llm-course/chapter2/3",
        "target": ""
      },
      {
        "id": "02.08",
        "title": "Chapter 2 › Tokenizers",
        "action": "Encode and decode text using a pretrained tokenizer.",
        "url": "https://huggingface.co/learn/llm-course/chapter2/4",
        "target": ""
      },
      {
        "id": "02.09",
        "title": "Chapter 2 › Handling multiple sequences",
        "action": "Batch, pad and apply attention masks.",
        "url": "https://huggingface.co/learn/llm-course/chapter2/5",
        "target": ""
      },
      {
        "id": "02.10",
        "title": "Chapter 2 › Putting it all together",
        "action": "Run the full inference pipeline without pipeline().",
        "url": "https://huggingface.co/learn/llm-course/chapter2/6",
        "target": ""
      },
      {
        "id": "02.11",
        "title": "Chapter 3 › Processing the data",
        "action": "Tokenize a dataset and prepare batches.",
        "url": "https://huggingface.co/learn/llm-course/chapter3/2",
        "target": ""
      },
      {
        "id": "02.12",
        "title": "Chapter 3 › Fine-tuning a model with the Trainer API",
        "action": "Run the Trainer example.",
        "url": "https://huggingface.co/learn/llm-course/chapter3/3",
        "target": ""
      },
      {
        "id": "02.13",
        "title": "Chapter 3 › A full training loop",
        "action": "Run the manual optimizer and evaluation loop.",
        "url": "https://huggingface.co/learn/llm-course/chapter3/4",
        "target": ""
      },
      {
        "id": "02.14",
        "title": "Chapter 3 › Understanding Learning Curves",
        "action": "Read the curves; identify overfitting and underfitting.",
        "url": "https://huggingface.co/learn/llm-course/chapter3/5",
        "target": ""
      },
      {
        "id": "02.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Load a pretrained model; generate text and inspect token probabilities.",
        "url": "",
        "target": ""
      }
    ]
  },
  "03": {
    "id": "03",
    "title": "Chat templates",
    "goal": "Practice special tokens, message formatting, generation prompts and multi-turn conversations.",
    "rank": 0,
    "tasks": [
      {
        "id": "03.01",
        "title": "Chapter 11 › Chat Templates",
        "action": "Run the examples with role-tagged messages.",
        "url": "https://huggingface.co/learn/llm-course/chapter11/2",
        "target": ""
      },
      {
        "id": "03.02",
        "title": "Chat templates",
        "action": "Use apply_chat_template; inspect special tokens and generation prompts.",
        "url": "https://huggingface.co/docs/transformers/chat_templating",
        "target": ""
      },
      {
        "id": "03.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Convert messages to model-ready token sequences.",
        "url": "",
        "target": ""
      }
    ]
  },
  "04": {
    "id": "04",
    "title": "PEFT, LoRA & quantization",
    "goal": "Follow PEFT Quicktour and quantization guide; freeze base weights, configure LoRA/QLoRA and train adapters.",
    "rank": 0,
    "tasks": [
      {
        "id": "04.01",
        "title": "Chapter 11 › LoRA (Low-Rank Adaptation)",
        "action": "Run the adapter example; inspect trainable parameters.",
        "url": "https://huggingface.co/learn/llm-course/chapter11/4",
        "target": ""
      },
      {
        "id": "04.02",
        "title": "Quicktour",
        "action": "Create a LoRA configuration; train and save an adapter.",
        "url": "https://huggingface.co/docs/peft/quicktour",
        "target": ""
      },
      {
        "id": "04.03",
        "title": "Quantization",
        "action": "Load a quantized model and prepare it for QLoRA training on compatible hardware.",
        "url": "https://huggingface.co/docs/peft/developer_guides/quantization",
        "target": ""
      },
      {
        "id": "04.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Fine-tune, save and reload a LoRA adapter.",
        "url": "",
        "target": ""
      }
    ]
  },
  "05": {
    "id": "05",
    "title": "Agent training foundations",
    "goal": "Complete published Units 0 and 1; understand harnesses, trajectories, rollouts and baseline evaluation.",
    "rank": 1,
    "tasks": [
      {
        "id": "05.01",
        "title": "Unit 0 › Welcome to the Training Agents course",
        "action": "Read the course objective; use only published units.",
        "url": "https://huggingface.co/learn/training-agents-course/unit0/introduction",
        "target": ""
      },
      {
        "id": "05.02",
        "title": "Unit 0 › Onboarding",
        "action": "Follow account and access instructions.",
        "url": "https://huggingface.co/learn/training-agents-course/unit0/onboarding",
        "target": ""
      },
      {
        "id": "05.03",
        "title": "Unit 0 › Setup",
        "action": "Set up the environment and run the setup checks.",
        "url": "https://huggingface.co/learn/training-agents-course/unit0/setup",
        "target": ""
      },
      {
        "id": "05.04",
        "title": "Unit 1 › Introduction",
        "action": "Read the unit overview.",
        "url": "https://huggingface.co/learn/training-agents-course/unit1/introduction",
        "target": ""
      },
      {
        "id": "05.05",
        "title": "Unit 1 › From responses to trajectories",
        "action": "Distinguish one response from an agent trajectory.",
        "url": "https://huggingface.co/learn/training-agents-course/unit1/from-responses-to-trajectories",
        "target": ""
      },
      {
        "id": "05.06",
        "title": "Unit 1 › Key terms",
        "action": "Map policy, rollout, reward and harness to code.",
        "url": "https://huggingface.co/learn/training-agents-course/unit1/vocabulary",
        "target": ""
      },
      {
        "id": "05.07",
        "title": "Unit 1 › Anatomy of an agent trace",
        "action": "Inspect actual agent messages, tool calls and results.",
        "url": "https://huggingface.co/learn/training-agents-course/unit1/anatomy-of-a-trace",
        "target": ""
      },
      {
        "id": "05.08",
        "title": "Unit 1 › Evaluating agents",
        "action": "Identify outcome metrics and evaluation setup.",
        "url": "https://huggingface.co/learn/training-agents-course/unit1/evaluating-agents",
        "target": ""
      },
      {
        "id": "05.09",
        "title": "Unit 1 › Hands-on: measure your baseline",
        "action": "Run the provided baseline evaluation and retain results.",
        "url": "https://huggingface.co/learn/training-agents-course/unit1/hands-on",
        "target": ""
      },
      {
        "id": "05.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Run a baseline agent and inspect a trajectory.",
        "url": "",
        "target": ""
      }
    ]
  },
  "06": {
    "id": "06",
    "title": "Agent harness",
    "goal": "Build a Python agent execution loop: function calling, schemas, tool dispatch, state, stopping conditions and traces.",
    "rank": 2,
    "tasks": [
      {
        "id": "06.01",
        "title": "Building agents",
        "action": "Read Core concepts, Tools and Orchestration; run a relevant code example.",
        "url": "https://developers.openai.com/tracks/building-agents",
        "target": ""
      },
      {
        "id": "06.02",
        "title": "Function calling",
        "action": "Implement tool schemas, tool-call dispatch and tool-result messages.",
        "url": "https://platform.openai.com/docs/guides/function-calling",
        "target": ""
      },
      {
        "id": "06.03",
        "title": "Bound the tool loop",
        "action": "Replay a tool timeout and a long conversation. Keep the task instructions and recent observations, retry only safe operations and log the stop reason when a turn or cost limit is reached.",
        "url": "",
        "target": ""
      },
      {
        "id": "06.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Execute a multi-tool task with a custom loop.",
        "url": "",
        "target": ""
      }
    ]
  },
  "07": {
    "id": "07",
    "title": "Inspect AI evaluation",
    "goal": "Follow tutorial, scorers, logs and viewer. Compare two agents on identical tasks; diagnose failures.",
    "rank": 3,
    "tasks": [
      {
        "id": "07.01",
        "title": "Tutorial",
        "action": "Run the sample evaluation end-to-end.",
        "url": "https://inspect.aisi.org.uk/tutorial.html",
        "target": ""
      },
      {
        "id": "07.02",
        "title": "Scoring",
        "action": "Write a custom deterministic scorer.",
        "url": "https://inspect.aisi.org.uk/scoring.html",
        "target": ""
      },
      {
        "id": "07.03",
        "title": "Evaluation Logs",
        "action": "Load logs and inspect sample results.",
        "url": "https://inspect.aisi.org.uk/eval-logs.html",
        "target": ""
      },
      {
        "id": "07.04",
        "title": "Log Viewer",
        "action": "Open the viewer and examine tool calls and errors.",
        "url": "https://inspect.aisi.org.uk/log-viewer.html",
        "target": ""
      },
      {
        "id": "07.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Evaluation suite with scores and inspectable logs.",
        "url": "",
        "target": ""
      }
    ]
  },
  "08": {
    "id": "08",
    "title": "OpenEnv environments",
    "goal": "Complete tutorials in order: Hello World; Using; Building; Deploying; MCP; Rubrics; Evaluating. Learn reset, actions, observations and termination.",
    "rank": 4,
    "tasks": [
      {
        "id": "08.01",
        "title": "Hello World",
        "action": "Install OpenEnv; start a server and run the sample environment.",
        "url": "https://huggingface.co/docs/openenv/tutorials/openenv-tutorial",
        "target": ""
      },
      {
        "id": "08.02",
        "title": "Your First Environment",
        "action": "Implement state, actions, observations, reset and step.",
        "url": "https://huggingface.co/docs/openenv/guides/first-environment",
        "target": ""
      },
      {
        "id": "08.03",
        "title": "Deploying an Environment",
        "action": "Build and deploy the environment.",
        "url": "https://huggingface.co/docs/openenv/getting_started/environment-builder",
        "target": ""
      },
      {
        "id": "08.04",
        "title": "MCP Environments",
        "action": "Expose and call an environment tool through MCP.",
        "url": "https://huggingface.co/docs/openenv/tutorials/mcp-environment",
        "target": ""
      },
      {
        "id": "08.05",
        "title": "Rubrics",
        "action": "Implement and combine reward components.",
        "url": "https://huggingface.co/docs/openenv/tutorials/rubrics",
        "target": ""
      },
      {
        "id": "08.06",
        "title": "Evaluating with Environments",
        "action": "Run an evaluation against an environment.",
        "url": "https://huggingface.co/docs/openenv/tutorials/evaluation-inspect",
        "target": ""
      },
      {
        "id": "08.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "Stateful environment with reset, tools and rewards.",
        "url": "",
        "target": ""
      }
    ]
  },
  "09": {
    "id": "09",
    "title": "Harbor task construction",
    "goal": "Create task specs, Docker environment and hidden verification. Run Oracle/NOP validation and benchmark trials.",
    "rank": 11,
    "tasks": [
      {
        "id": "09.01",
        "title": "Quickstart",
        "action": "Install Harbor and run a sample trial.",
        "url": "https://github.com/harbor-framework/docs/blob/main/quickstart.mdx",
        "target": ""
      },
      {
        "id": "09.02",
        "title": "Creating Tasks",
        "action": "Create a task directory, instructions, Dockerfile, solution and tests.",
        "url": "https://github.com/harbor-framework/docs/blob/main/guides/creating-tasks.mdx",
        "target": ""
      },
      {
        "id": "09.03",
        "title": "harbor — repository",
        "action": "Follow the README commands for Oracle/NOP and trials; inspect artifacts.",
        "url": "https://github.com/harbor-framework/harbor",
        "target": ""
      },
      {
        "id": "09.✓",
        "title": "BUILD / VERIFY — completion evidence",
        "action": "One reproducible task with passing Oracle and failing NOP.",
        "url": "",
        "target": ""
      }
    ]
  },
  "M1": {
    "id": "M1",
    "title": "Hardened Sandbox Runner",
    "goal": "Build an async Docker runner with --network=none, read-only root + tmpfs /tmp, --cap-drop=ALL, strict CPU/RAM/swap/PID caps, and hard timeouts with zero leaked containers.",
    "rank": 0,
    "tasks": [
      {
        "id": "M1.01",
        "title": "Docker Resource Constraints",
        "action": "Implement --cpus, --memory, --memory-swap (equal to --memory to block swap), and --pids-limit; verify limits trigger OOM/fork-bomb containment.",
        "url": "https://docs.docker.com/engine/containers/resource_constraints/",
        "target": "src/engine/sandbox.py"
      },
      {
        "id": "M1.02",
        "title": "Docker Seccomp Security Profiles",
        "action": "Keep Docker default seccomp profile active, add --cap-drop=ALL and --security-opt=no-new-privileges, and run as non-root (--user 65534:65534).",
        "url": "https://docs.docker.com/engine/security/seccomp/",
        "target": "src/engine/sandbox.py"
      },
      {
        "id": "M1.03",
        "title": "gVisor Isolation Architecture (Reference)",
        "action": "Review syscall interception vs. standard Docker runc so you can explain kernel-isolation tradeoffs and drop-in --runtime=runsc upgrades in design interviews.",
        "url": "https://gvisor.dev/docs/architecture_guide/intro/",
        "target": "src/engine/sandbox.py"
      },
      {
        "id": "M1.04",
        "title": "Docker SDK for Python — Containers",
        "action": "Option A: launch & force-remove isolated containers via docker-py (network_mode=\"none\", read_only=True, tmpfs, mem_limit, detach=True).",
        "url": "https://docker-py.readthedocs.io/en/stable/containers.html",
        "target": "src/engine/sandbox.py"
      },
      {
        "id": "M1.05",
        "title": "Python asyncio.subprocess",
        "action": "Option B: shell out to docker run using create_subprocess_exec(), communicate() (avoiding pipe deadlocks), and asyncio.wait_for() + docker rm -f on timeout.",
        "url": "https://docs.python.org/3/library/asyncio-subprocess.html",
        "target": "src/engine/sandbox.py"
      },
      {
        "id": "M1.✓",
        "title": "BUILD / VERIFY — Milestone 1 Gate",
        "action": "Run 4 checks on alpine: (1) id -u returns 65534, (2) outbound HTTP fails immediately, (3) write to / fails while /tmp succeeds, (4) sleep 10 aborts at 2s with 0 containers left in docker ps -a.",
        "url": "",
        "target": "src/engine/sandbox.py"
      }
    ]
  },
  "M2": {
    "id": "M2",
    "title": "Harbor Tasks & Isolated Verifier",
    "goal": "Author 3–5 Linux/Python debugging or config-repair tasks in Harbor format and grade outputs in a fresh, isolated verifier container with NOP and Oracle checks.",
    "rank": 0,
    "tasks": [
      {
        "id": "M2.01",
        "title": "Harbor Quick Start",
        "action": "Install Harbor, run a sample trial in Docker, and inspect the generated job/trial directory artifacts and /logs/verifier/reward.txt output.",
        "url": "https://docs.harborframework.com/getting-started/quick-start",
        "target": "tasks/"
      },
      {
        "id": "M2.02",
        "title": "Harbor — Create a Task Tutorial",
        "action": "Scaffold 3–5 custom tasks with instruction.md, task.toml, environment/Dockerfile, solution/solve.sh, and tests/test.sh + test_outputs.py.",
        "url": "https://docs.harborframework.com/tutorials/create-a-task",
        "target": "tasks/"
      },
      {
        "id": "M2.03",
        "title": "Harbor Creating Tasks Guide (GitHub)",
        "action": "Apply Harbor conventions for verifier/agent timeouts, clean Dockerfiles (no leaked git history/solutions), and deterministic assertions.",
        "url": "https://github.com/harbor-framework/docs/blob/main/guides/creating-tasks.mdx",
        "target": "tasks/"
      },
      {
        "id": "M2.04",
        "title": "Harbor Repository — Oracle & NOP Runs",
        "action": "Wire automated NOP (do-nothing) and Oracle (solution/solve.sh) baseline runners and verify trial artifacts match Harbor conventions.",
        "url": "https://github.com/harbor-framework/harbor",
        "target": "src/engine/verifier.py"
      },
      {
        "id": "M2.05",
        "title": "Prime Intellect Verifiers — Isolated Scoring",
        "action": "Model ScoringConfig(mode=\"isolated\"): copy only declared agent artifacts into a fresh grading container so the agent never sees or mutates tests/.",
        "url": "https://docs.primeintellect.ai/verifiers/building-environments",
        "target": "src/engine/verifier.py"
      },
      {
        "id": "M2.✓",
        "title": "BUILD / VERIFY — Milestone 2 Gate",
        "action": "Every task scores 0 on NOP and 1 on Oracle inside an isolated grading container, and an agent script attempting to tamper with test files fails to spoof reward=1.",
        "url": "",
        "target": "tasks/, verifier.py"
      }
    ]
  },
  "M3": {
    "id": "M3",
    "title": "Agent Loop, Inspect Ai & Anti-Cheat Tests",
    "goal": "Build a multi-turn tool-calling agent loop with step/token caps and traces, hook into Inspect AI logs, and lock down verifiers with parametrized adversarial pytest suites.",
    "rank": 0,
    "tasks": [
      {
        "id": "M3.01",
        "title": "OpenAI — Building Agents Guide",
        "action": "Implement core multi-turn agent loop: state tracking, tool execution boundaries, max-step / max-token stopping conditions, and structured JSONL trace logging.",
        "url": "https://developers.openai.com/tracks/building-agents",
        "target": "src/engine/agent.py"
      },
      {
        "id": "M3.02",
        "title": "OpenAI — Function Calling Guide",
        "action": "Define strict tool schemas, dispatch tool calls into sandbox.py, capture stdout/stderr/exit codes as tool-result messages, and keep API keys strictly host-side.",
        "url": "https://platform.openai.com/docs/guides/function-calling",
        "target": "src/engine/agent.py"
      },
      {
        "id": "M3.03",
        "title": "Inspect AI — Tutorial",
        "action": "Wrap your tasks with @task, @solver, and @scorer, set time/token/message limits, and run end-to-end evals producing standard .eval logs.",
        "url": "https://inspect.aisi.org.uk/tutorial.html",
        "target": "src/engine/agent.py"
      },
      {
        "id": "M3.04",
        "title": "Inspect AI — Custom Scoring",
        "action": "Write a custom deterministic @scorer that executes your isolated verifier and returns structured Score objects with explanations and metadata.",
        "url": "https://inspect.aisi.org.uk/scoring.html",
        "target": "src/engine/verifier.py"
      },
      {
        "id": "M3.05",
        "title": "Inspect AI — Eval Logs & Log Viewer",
        "action": "Load logs programmatically with read_eval_log() and inspect multi-turn tool calls, errors, and token usage in inspect view.",
        "url": "https://inspect.aisi.org.uk/eval-logs.html",
        "target": "src/engine/agent.py"
      },
      {
        "id": "M3.06",
        "title": "pytest — Parametrized Adversarial Testing",
        "action": "Build @pytest.mark.parametrize regression matrices per task: valid fix, alternative valid fix, partial, empty/malformed, boundary, and reward-hacking payloads.",
        "url": "https://docs.pytest.org/en/stable/how-to/parametrize.html",
        "target": "tests/test_verifiers.py"
      },
      {
        "id": "M3.✓",
        "title": "BUILD / VERIFY — Milestone 3 Gate",
        "action": "inspect view displays full multi-turn tool trajectories and scores for a live run, and pytest passes across all legitimate, edge-case, and planted cheating inputs.",
        "url": "",
        "target": "agent.py, tests/"
      }
    ]
  },
  "M4": {
    "id": "M4",
    "title": "Durable Concurrent Queue & Tracing",
    "goal": "Scale to concurrent rollouts using asyncio worker pools, Postgres FOR UPDATE SKIP LOCKED leasing, jittered idempotent retries, and end-to-end OpenTelemetry traces.",
    "rank": 0,
    "tasks": [
      {
        "id": "M4.01",
        "title": "Python asyncio — Coroutines & TaskGroup",
        "action": "Use asyncio.TaskGroup, asyncio.timeout(), and clean cancellation handling to run bounded parallel rollouts without orphaned tasks.",
        "url": "https://docs.python.org/3/library/asyncio-task.html",
        "target": "src/engine/queue.py"
      },
      {
        "id": "M4.02",
        "title": "Python asyncio — Bounded Queues",
        "action": "Implement an asyncio.Queue(maxsize=...) worker pool with explicit backpressure, task_done(), join(), and graceful shutdown.",
        "url": "https://docs.python.org/3/library/asyncio-queue.html",
        "target": "src/engine/queue.py"
      },
      {
        "id": "M4.03",
        "title": "PostgreSQL — SELECT FOR UPDATE SKIP LOCKED",
        "action": "Create a rollout_jobs table and lease pending jobs atomically inside explicit transactions using FOR UPDATE SKIP LOCKED so crashed workers auto-release locks.",
        "url": "https://www.postgresql.org/docs/current/sql-select.html",
        "target": "src/engine/queue.py"
      },
      {
        "id": "M4.04",
        "title": "Psycopg 3 — AsyncConnectionPool",
        "action": "Connect async workers to Postgres cleanly with psycopg_pool.AsyncConnectionPool, connection health checks, and bounded pool sizes.",
        "url": "https://www.psycopg.org/psycopg3/docs/advanced/pool.html",
        "target": "src/engine/queue.py"
      },
      {
        "id": "M4.05",
        "title": "AWS Builders' Library — Timeouts, Retries & Jitter",
        "action": "Classify retryable infra/API errors (429, 5xx, container startup) vs. terminal failures and implement bounded exponential backoff with full jitter.",
        "url": "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/",
        "target": "src/engine/queue.py"
      },
      {
        "id": "M4.06",
        "title": "AWS Builders' Library — Idempotent APIs",
        "action": "Key every trial by a deterministic idempotency key (run_id + task_id + attempt) so retried workers never write duplicate scores or corrupt artifacts.",
        "url": "https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/",
        "target": "src/engine/queue.py"
      },
      {
        "id": "M4.07",
        "title": "OpenTelemetry Python — Getting Started",
        "action": "Configure OpenTelemetry tracer/exporter in your Python engine to emit structured traces to console or local OTLP collector.",
        "url": "https://opentelemetry.io/docs/languages/python/getting-started/",
        "target": "src/engine/telemetry.py"
      },
      {
        "id": "M4.08",
        "title": "OpenTelemetry Python — Manual Instrumentation",
        "action": "Wrap job lease, container start, each tool call, and verification in nested start_as_current_span() blocks with run_id, task_id, and error attributes.",
        "url": "https://opentelemetry.io/docs/languages/python/instrumentation/",
        "target": "src/engine/telemetry.py"
      },
      {
        "id": "M4.✓",
        "title": "BUILD / VERIFY — Milestone 4 Gate",
        "action": "Run 8 concurrent trials, kill -9 one worker mid-run, verify another worker recovers the job with zero duplicate outputs, and pinpoint an injected timeout in an OTel trace.",
        "url": "",
        "target": "queue.py, telemetry.py"
      }
    ]
  },
  "M5": {
    "id": "M5",
    "title": "Eval Stats & Failure Taxonomy",
    "goal": "Analyze repeated trials with pass@k, pass^k, and bootstrap confidence intervals; separate infra failures from model failures; calibrate LLM judges against deterministic truth.",
    "rank": 0,
    "tasks": [
      {
        "id": "M5.01",
        "title": "Inspect AI — Metrics & Trial Analysis",
        "action": "Load logs via samples_df()/evals_df() and implement unbiased pass@k, pass^k (consistency), trial variance, and 95% bootstrap confidence intervals.",
        "url": "https://inspect.aisi.org.uk/metrics.html",
        "target": "src/engine/stats.py"
      },
      {
        "id": "M5.02",
        "title": "Inspect AI — Evaluation Sets",
        "action": "Run repeatable multi-trial evaluation sets with automatic crash resumption and log retention across model or prompt revisions.",
        "url": "https://inspect.aisi.org.uk/eval-sets.html",
        "target": "src/engine/stats.py"
      },
      {
        "id": "M5.03",
        "title": "Inspect AI — Scoring Workflow",
        "action": "Re-score saved logs offline to compare your deterministic verifier against an LLM-as-a-judge rubric, measuring agreement and categorizing agent/verifier/infra failures.",
        "url": "https://inspect.aisi.org.uk/scoring-workflow.html",
        "target": "src/engine/stats.py"
      },
      {
        "id": "M5.04",
        "title": "Hugging Face Datasets — Dedupe & Task-Family Splits",
        "action": "Version task records cleanly, deduplicate before splitting, and partition by task family to prevent train/eval leakage.",
        "url": "https://huggingface.co/docs/datasets/process",
        "target": "src/engine/stats.py"
      },
      {
        "id": "M5.✓",
        "title": "BUILD / VERIFY — Milestone 5 Gate",
        "action": "One CLI command prints a reproducible comparison table (pass@k, pass^k, 95% bootstrap CI), flags high-variance flaky tasks, and logs deterministic-vs-judge disagreements.",
        "url": "",
        "target": "src/engine/stats.py"
      }
    ]
  },
  "M6": {
    "id": "M6",
    "title": "Rlvr / Grpo Seam & Interview Polish",
    "goal": "Expose your deterministic verifier as a verifiable RL reward function for Verifiers/TRL GRPO, test reward shaping vs. reward hacking, and document the system cold.",
    "rank": 0,
    "tasks": [
      {
        "id": "M6.01",
        "title": "Prime Intellect Verifiers — Overview & Architecture",
        "action": "Review Taskset, Harness, Trace, and interception-server architecture to map your custom engine onto industry-standard RL environment abstractions.",
        "url": "https://docs.primeintellect.ai/verifiers/overview",
        "target": "rl_bridge/"
      },
      {
        "id": "M6.02",
        "title": "Prime Intellect Verifiers — Repository",
        "action": "Wrap at least one of your verified Harbor tasks into a Verifiers taskset with @vf.reward hooks and inspect multi-turn trace capture.",
        "url": "https://github.com/PrimeIntellect-ai/verifiers",
        "target": "rl_bridge/"
      },
      {
        "id": "M6.03",
        "title": "HF LLM Course Ch. 12 — GRPO Mechanics",
        "action": "Review grouped generations, group-relative advantage normalization, KL penalty, and why degenerate/gameable rewards cause GRPO collapse.",
        "url": "https://huggingface.co/learn/llm-course/chapter12/3b",
        "target": "rl_bridge/"
      },
      {
        "id": "M6.04",
        "title": "Hugging Face TRL — GRPOTrainer",
        "action": "Expose your deterministic verifier as a custom Python reward callable (prompts, completions -> list[float]) and run a small GRPO sanity check.",
        "url": "https://huggingface.co/docs/trl/en/grpo_trainer",
        "target": "rl_bridge/"
      },
      {
        "id": "M6.05",
        "title": "Prime Intellect — Training & Reward Shaping",
        "action": "Compare sparse pass/fail vs. partial/gated/penalty rewards on your task; document one reward-hacking vulnerability and how your isolated verifier blocks it.",
        "url": "https://docs.primeintellect.ai/verifiers/training",
        "target": "rl_bridge/"
      },
      {
        "id": "M6.✓",
        "title": "BUILD / VERIFY — Final Project Gate",
        "action": "Ship a clean README covering architecture, security boundaries, failure taxonomy, and reward-shaping results—and walk through every file and tradeoff cold in a 10-min defense.",
        "url": "",
        "target": "rl_bridge/, README.md"
      }
    ]
  }
};
