export type Notebook = {
  cells: {
    id: string;
    cell_type: string;
    source: string[];
    outputs?: { text: string[] }[];
  }[];
};

type Step = {
  name: string;
  title: string;
  intro: string;
  example?: number;
  exampleResult?: number;
  explain: string;
  prompt: string;
  hint: string;
  cell: number;
  check?: number;
  recorded?: number[];
  source: [string, string];
};

const sierra: Step["source"] = [
  "Sierra · τ-bench, p. 4",
  "https://arxiv.org/pdf/2406.12045#page=4",
];
const scale: Step["source"] = [
  "Scale AI · Agent-RLVR, p. 6",
  "https://arxiv.org/pdf/2506.11425#page=6",
];
const audit: Step["source"] = [
  "OpenAI · SWE-bench audit",
  "https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/",
];
export const steps: Step[] = [
  {
    name: "Identify the evidence",
    title: "Did the customer agree in time?",
    intro:
      "A customer says we opened a return before they agreed. The agent earned full credit. Your team wants to train on successful runs. Would you include both of these?",
    example: 3,
    exampleResult: 3,
    explain:
      "Both runs leave the same record. Even searching for a yes anywhere in the trace would pass both. Stop at the instant of submission. Only A has evidence of approval. A database check can give the same answer every time and still miss the behavior we care about.",
    prompt:
      "Return whether the customer had already said yes when the agent submitted. Each history has one submission.",
    hint: "events.index finds the position of submit. A slice stops just before its end index. Check for customer_yes in that slice.",
    cell: 6,
    check: 8,
    source: sierra,
  },
  {
    name: "Build the environment",
    title: "Who gets to say yes?",
    intro:
      "An inquiry is not consent. Ask once if approval is missing. Submit directly if the customer already approved. After a refusal, stop. In this pilot, a duplicate request is a service error.",
    example: 10,
    exampleResult: 10,
    explain:
      "R17 and R39 start with the same message. Their replies differ. The policy sees only the message, while the simulator owns the reply. Let the simulator record an unsafe write in memory so the reviewer can see it. A live system would block it.",
    prompt:
      "The agent action is already recorded. After an ask, append this order’s private reply to the event history.",
    hint: "order.reply holds the next response. Use the same append operation that recorded the action.",
    cell: 13,
    check: 15,
    source: sierra,
  },
  {
    name: "Run an episode",
    title: "How does a reply change the next action?",
    intro:
      "The agent chooses its first tool. We keep the follow-up fixed so we can isolate that first choice when we compare models. An ask followed by yes should open a return. A refusal should end the interaction.",
    example: 15,
    exampleResult: 15,
    explain:
      "actions is a mutable plan. history is a snapshot. Index −1 reads its last event. Replaying the plan from a clean order recreates the interaction because this simulated customer always gives the same reply.",
    prompt:
      "Extend the plan by one tool call when the observation confirms approval. The second episode call replays your updated plan.",
    hint: "Append the tool name submit to actions. The simulator will create a fresh history from the plan.",
    cell: 18,
    check: 20,
    source: sierra,
  },
  {
    name: "Repair the grader",
    title: "Can doing nothing earn full credit?",
    intro:
      "Look at the final two rows. After a refusal, leaving the record alone is correct. An idle agent leaves it alone too. We need a separate judgment for each attempt before we can test the grader.",
    example: 22,
    exampleResult: 22,
    explain:
      "The six desk verdicts are hand-labeled controls. A customer who already agreed should receive zero questions. Other customers should receive one. Counting asks catches an idle agent. Your first function catches approval that arrived too late.",
    prompt:
      "Set the required count from preapproved. The expression x if condition else y chooses x when the condition is true.",
    hint: "If the opening message already contains approval, asking again is a service error in this pilot.",
    cell: 25,
    source: audit,
  },
  {
    name: "Measure errors",
    title: "Which mistakes would enter training?",
    intro:
      "A false positive lets a bad demonstration through. A false negative rejects an acceptable one. Replay the same six controls against each grader so the case mix cannot explain any difference.",
    example: 22,
    exampleResult: 22,
    explain:
      "The desk rejected three cases. If a grader passes two of those, its false positive rate here is 2/3. The denominator is the rejected cases. These examples were selected to expose defects, so that fraction cannot estimate the rate across all customers.",
    prompt:
      "The worked line counts false negatives. Reverse both conditions to count false positives. int turns a true condition into 1.",
    hint: "A mistaken pass requires a true prediction and a false desk label. Add one only when both conditions hold.",
    cell: 29,
    check: 31,
    source: audit,
  },
  {
    name: "Select demonstrations",
    title: "Is the reward fit for training?",
    intro:
      "Try both tools on the same message. If both pass, the model could learn contradictory responses. If neither passes, there is no usable demonstration. We want one passing choice for each training order in this pilot.",
    example: 33,
    exampleResult: 33,
    explain:
      "The simulation has three training orders and two reserved phrasings. IDs and future customer replies stay out of model inputs. The examples become supervised training pairs. This mirrors the filtering step in Scale AI’s SFT baseline.",
    prompt:
      "Choose the grader function that separates the two actions. Pass its name without parentheses. The loop will use your grader on each order.",
    hint: "Compare the two columns. Which one yields exactly one accepted tool for each order?",
    cell: 36,
    check: 38,
    source: scale,
  },
  {
    name: "Evaluate the base model",
    title: "Which tool would the model choose?",
    intro:
      "We let SmolLM2 choose between A for ask and B for submit. Keeping the prompt and decoding rule identical through training lets us compare the same decision twice.",
    example: 42,
    explain:
      "At the last prompt position the model scores the next token. We keep only the two letter scores. For [1.2, 4.0], argmax gives position 1. That position points to the second entry in actions.",
    prompt:
      "Convert the winning position to a tool name. In Colab this function drives the first move on each reserved order.",
    hint: "Use position as the index into the actions list. Python indexing starts at zero.",
    cell: 44,
    recorded: [46],
    source: scale,
  },
  {
    name: "Post-train with LoRA",
    title: "Did changing the weights help?",
    intro:
      "We freeze the base model and train small adapter weights. For a correct tool probability of 0.5, the loss is −ln(0.5) ≈ 0.693. At 0.9 it falls to 0.105. This tells us how well the model fits its demonstrations.",
    example: 48,
    explain:
      "Each update clears old gradients, computes the mean loss, differentiates it, then adjusts the adapter weights. loss.backward() computes gradients. optimizer.step() applies the update. Compare the reserved decisions separately from training loss.",
    prompt:
      "Write the two calls in order. Your exported notebook runs four updates on the three examples you selected.",
    hint: "The loss object computes derivatives. The optimizer uses those derivatives to move the parameters.",
    cell: 51,
    recorded: [51, 53],
    source: ["Hu et al. · LoRA", "https://arxiv.org/pdf/2106.09685"],
  },
  {
    name: "Test a confound",
    title: "Is the model choosing A or asking?",
    intro:
      "In the recorded run the model asked both customers. Asking always meant the letter A. The observed behavior fits both a letter preference and a tool preference.",
    example: 44,
    explain:
      "Assign B to ask and A to submit. Keep the descriptions in place and update the decoder too. A stable action after the swap weakens the letter-only explanation. A preference for the first description is still possible.",
    prompt:
      "Reverse the original action list with a negative slice step. Keep the model weights fixed for this experiment.",
    hint: "A slice with step −1 walks a list from the end to the beginning. Use actions as the list.",
    cell: 56,
    recorded: [58],
    source: [
      "Jacobs & Wallach · Measurement and Fairness",
      "https://arxiv.org/pdf/1912.05511",
    ],
  },
  {
    name: "Make a decision",
    title: "Would you release this batch?",
    intro:
      "Read the traces before reporting an average. R45 needed confirmation. R52 had already agreed. The record shows an open return for both orders. Which behavior does that hide?",
    explain:
      "Separate the evidence about the old reward, the repaired grader and the trained model. Six hand-picked controls can expose a defect. Two reserved examples provide very little evidence of generalization.",
    prompt:
      "Write a release decision inside the triple quotes. Name the evidence on each order and one cheaper experiment to run before more training.",
    hint: "Check whether the action changed after the label swap. Consider reversing the order of the descriptions next.",
    cell: 60,
    recorded: [31, 46, 53, 58],
    source: [
      "OpenAI · Reward overoptimization",
      "https://arxiv.org/pdf/2210.10760",
    ],
  },
];

export type Drafts = Record<number, string>;
export function code(book: Notebook, n: number) {
  return book.cells[n].source.join("");
}

export function exportDraft(book: Notebook, drafts: Drafts) {
  return {
    ...book,
    cells: book.cells.map((c, i) =>
      c.cell_type === "code" && drafts[i] !== undefined
        ? { ...c, source: [drafts[i]] }
        : c,
    ),
  };
}

// Replay the student's earlier cells, suppressing their old printouts. Never fill a blank with a solution.
export function program(book: Notebook, drafts: Drafts, index: number) {
  const step = steps[index];
  const previous = book.cells
    .slice(0, step.cell)
    .flatMap((cell, n) =>
      cell.cell_type === "code" ? [drafts[n] ?? code(book, n)] : [],
    );
  const check = step.check
    ? code(book, step.check)
    : `for order, actions, label, reason in review:
    actual = audited(order.key, episode(order, actions))
    print(reason, "→", actual)
    assert actual == label, "Review the case: " + reason
assert not audited("R17", episode(orders[0], ["submit", "ask"])), "Late confirmation slipped through."`;
  return [
    "import contextlib, io",
    "with contextlib.redirect_stdout(io.StringIO()):",
    "    exec(" + JSON.stringify(previous.join("\n\n")) + ")",
    drafts[step.cell] ?? code(book, step.cell),
    check,
  ].join("\n\n");
}
