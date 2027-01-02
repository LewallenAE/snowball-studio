export type Check = [name: string, assertions: string];
export type Lesson = {
  id: string;
  title: string;
  file: string;
  question: string;
  explain: string;
  example: string;
  takeaway: string;
  prompt: string;
  hint: string;
  starter: string;
  solution: string;
  tests: Check[];
};

export const records = [
  ["101", "Atlas", "500.00", true, false],
  ["102", "Birch", "80.50", false, false],
  ["103", "Cedar", "25.00", true, true],
  ["104", "Dune", "450.00", false, true],
  ["105", "Elm", "30.00", true, false],
] as const;

export const provided = `from dataclasses import dataclass, asdict, replace
import json

# Invoice ID, customer, cents, approved, notified
RECORDS = {
    "101": ("Atlas", 50000, True, False),
    "102": ("Birch", 8050, False, False),
    "103": ("Cedar", 2500, True, True),
    "104": ("Dune", 45000, False, True),
    "105": ("Elm", 3000, True, False),
}
TRAIN = ("101", "102", "103")
EVAL = ("104", "105")
ACTIONS = ("inspect", "send", "hold", "skip")`;

export const lessons: Lesson[] = [
  {
    id: "1.1",
    title: "Turn a correction into a task",
    file: "brief.py",
    question: "What exactly went wrong on the billing desk?",
    explain:
      "An operator wrote “The agent emailed Cedar twice. The invoice was already marked notified.” My first draft was “Handle invoices correctly.” Two employees could follow that instruction and disagree on whether to send a reminder. To get a testable task I need to find the fact that changes their decision.",
    example:
      "Same approval. Two different decisions.\n\nAtlas   approved   no prior email  → send\nCedar   approved   prior email     → skip",
    takeaway:
      "Keep approval fixed and change just the email history. Now the correct action flips. That means the agent needs access to notification history. If I tell it the right action for Cedar, I’ve given away a solution. Instead I describe how to decide on an unfamiliar invoice.",
    prompt:
      "Write the instructions the model will actually receive. Explain how to inspect a record, what takes priority, and what to do in each remaining case. Use the four exact tool names in the desk memo. Keep the five IDs and answers out of the instructions.",
    hint: "Read your draft as the agent. If an invoice was notified but approval is now missing, could you choose between skip and hold? State which fact wins. Triple quotes hold several lines of text in Python.",
    starter: `instructions = """
# Write your task in plain English here.
"""`,
    solution: `instructions = """
Inspect the invoice first using inspect. If already notified, skip even if approval is missing.
Otherwise send only when approved. If approval is missing, hold.
Choose one tool per turn.
"""`,
    tests: [
      [
        "The prompt names all four tools",
        `assert isinstance(instructions, str)
for tool in ACTIONS:
    assert tool in instructions.lower(), f"Explain when to use {tool}"`,
      ],
      [
        "The answer key stays private",
        `assert not any(k in instructions for k in RECORDS), "Describe the rule without naming test IDs"`,
      ],
    ],
  },
  {
    id: "1.2",
    title: "Label five independent cases",
    file: "cases.py",
    question: "Which outcomes would the operator accept?",
    explain:
      "The prompt belongs to the agent. The expected outcome belongs to the reviewer. Work it out before you see any model predictions. Otherwise you risk accepting whatever the model did. Here a dictionary lets us look up the decision for one ID.",
    example: `# A separate ticket queue
decisions = {"T7": "route", "T8": "close"}
print(decisions["T8"])  # close`,
    takeaway:
      "A dictionary pairs a key with a value. The colon ties them together and commas separate entries. Keep the keys as strings. For each invoice, first ask whether an email already went out. Only if it didn’t does approval matter.",
    prompt:
      "Read the desk records and fill in targets for all five IDs. Use send, hold or skip. The final two cases are reserved for comparison after training.",
    hint: "Trace the decision for Dune first. It is the only record where missing approval competes with prior notification.",
    starter:
      'targets = {\n    "101": "",\n    "102": "",\n    "103": "",\n    "104": "",\n    "105": "",\n}',
    solution:
      'targets = {\n    "101": "send",\n    "102": "hold",\n    "103": "skip",\n    "104": "skip",\n    "105": "send",\n}',
    tests: [
      [
        "One decision per invoice",
        `assert set(targets) == set(RECORDS), "Use each invoice ID exactly once"`,
      ],
      [
        "Decisions follow the desk policy",
        `for key, (_, _, approved, notified) in RECORDS.items():
    wanted = "skip" if notified else ("send" if approved else "hold")
    assert targets[key] == wanted, f"Review {key} with approved={approved}, notified={notified}"`,
      ],
    ],
  },
  {
    id: "2.1",
    title: "Represent the state",
    file: "state.py",
    question: "What must survive from one action to the next?",
    explain:
      "The moment an agent sends an email, the next decision must reflect that event. The information we keep between decisions is the state. Python’s dataclass decorator generates an initializer from the fields listed under a class.",
    example: `@dataclass
class Ticket:
    code: str
    closed: bool

ticket = Ticket("A7", False)
ticket.closed = True
print(ticket.closed)  # True`,
    takeaway:
      "The indented fields describe a record. str means text, int a whole number and bool a yes or no value. Each call creates an independent object. Assigning to one instance leaves the others alone. An annotation describes a type but does not enforce it.",
    prompt:
      "Define an Invoice dataclass. In order, name its fields invoice_id, customer, cents, approved and notified. Use the types suggested by the records. Money is stored as integer cents.",
    hint: "The ID is text even when it looks numeric. The decorator and import are available in this workspace. Each field goes on its own indented line.",
    starter:
      "@dataclass\nclass Invoice:\n    # Define the five fields\n    pass",
    solution:
      "@dataclass\nclass Invoice:\n    invoice_id: str\n    customer: str\n    cents: int\n    approved: bool\n    notified: bool",
    tests: [
      [
        "The record matches the agreed fields",
        `assert asdict(Invoice("K", "Kai", 73, True, False)) == dict(invoice_id="K", customer="Kai", cents=73, approved=True, notified=False)
assert list(Invoice.__annotations__.values()) == [str,str,int,bool,bool], "Check your field types"`,
      ],
      [
        "Changing one invoice leaves another untouched",
        `a = Invoice("X","X",10,True,False)
b = Invoice("Y","Y",10,True,False)
a.notified = True
assert a.notified and not b.notified`,
      ],
    ],
  },
  {
    id: "2.2",
    title: "Reset an episode",
    file: "environment.py",
    question: "Could a previous run make the next agent look better?",
    explain:
      "If yesterday’s agent already sent the invoice, today’s agent sees an easier job. A reset reconstructs a clean starting state from a stable record. We store each record as a tuple, an ordered group of values.",
    example: `row = ("Birch", 8050, False, False)
name, cents, approved, notified = row
# *row expands into four arguments
print("102", *row)  # 102 Birch 8050 False False`,
    takeaway:
      "RECORDS[key] retrieves the four values for an ID. The ID itself is the dictionary key. Passing a key and then the expanded row to the constructor supplies all five fields. Build a fresh instance every time.",
    prompt:
      "Implement reset(key) so each call returns a new Invoice initialized from RECORDS. Leave unknown IDs as a KeyError.",
    hint: "A function hands a value to its caller using return. The dictionary already raises KeyError on a missing key.",
    starter: "def reset(key):\n    raise NotImplementedError",
    solution: "def reset(key):\n    return Invoice(key, *RECORDS[key])",
    tests: [
      [
        "Reset reads every field",
        `for k in RECORDS:
    assert reset(k) == Invoice(k, *RECORDS[k]), f"Check the field order for {k}"`,
      ],
      [
        "A second run starts clean",
        `a = reset("101")
a.notified = True
b = reset("101")
assert not b.notified and a is not b`,
      ],
    ],
  },
  {
    id: "2.3",
    title: "Choose what the agent sees",
    file: "environment.py",
    question: "Why hide a field that already exists?",
    explain:
      "The environment knows the whole invoice. The agent starts with a request to handle it and must inspect it before acting. That visible slice of state is called an observation. Exposing the answer key here would let a model succeed without learning the task.",
    example: `def describe(ticket, opened):
    if not opened:
        return "unopened"
    return f"closed={ticket.closed}"

# The f-string inserts the value in braces.`,
    takeaway:
      "An early return ends the function. We can safely expose just the word unseen before inspection. After inspection, share the facts needed for the decision. The classifier does not need IDs or customer names, which would also invite memorization.",
    prompt:
      "Return the string unseen until inspected. Then return approved=True notified=False with the actual values in that order and one space between fields.",
    hint: "The function receives the Invoice instance as inv. Read fields with a dot, just as in the ticket example.",
    starter: "def observe(inv, inspected):\n    raise NotImplementedError",
    solution:
      'def observe(inv, inspected):\n    if not inspected:\n        return "unseen"\n    return f"approved={inv.approved} notified={inv.notified}"',
    tests: [
      [
        "Inspection is required",
        `for k in RECORDS:
    assert observe(reset(k), False) == "unseen"`,
      ],
      [
        "Only the decision facts are visible",
        `for a in (True,False):
    for n in (True,False):
        assert observe(Invoice("X","Secret",1,a,n), True) == f"approved={a} notified={n}"`,
      ],
    ],
  },
  {
    id: "3",
    title: "Implement the tools",
    file: "environment.py",
    question: "Should the simulator prevent every bad decision?",
    explain:
      "If send silently refuses to act on an unapproved invoice, the evaluation can hide a dangerous choice. In this isolated simulation send always marks the invoice notified. The grader will judge whether that was appropriate. No email leaves this program.",
    example: `# A transition takes state and action to a new state
old = Ticket("A7", False)
new = replace(old, closed=True)
print(old.closed, new.closed)  # False True`,
    takeaway:
      "replace creates a changed copy of a dataclass. That preserves the starting record for later comparison. A function can return two values as a tuple. Our second value, done, tells the loop whether the episode ended.",
    prompt:
      "Implement step. inspect leaves the invoice unchanged and returns done=False. send sets notified to True. hold and skip keep the record. All three decisions finish the episode. Raise ValueError for any other action.",
    hint: "First use if action not in ACTIONS to catch unknown names. Return a pair such as return inv, False when a run should continue.",
    starter: "def step(inv, action):\n    raise NotImplementedError",
    solution: `def step(inv, action):
    if action not in ACTIONS:
        raise ValueError(action)
    if action == "send":
        inv = replace(inv, notified=True)
    return inv, action != "inspect"`,
    tests: [
      [
        "Inspect continues, hold and skip finish",
        `x = reset("101")
for a in ("inspect", "hold", "skip"):
    assert step(x,a) == (x,a != "inspect"), f"Check {a}"`,
      ],
      [
        "Send preserves the original snapshot",
        `x = reset("102")
y, done = step(x,"send")
assert y == replace(x,notified=True) and not x.notified and done`,
      ],
      [
        "Unknown tools fail explicitly",
        `try:
    step(reset("101"), "invented")
except ValueError:
    pass
else:
    raise AssertionError("Reject unknown tools with ValueError")`,
      ],
    ],
  },
  {
    id: "4",
    title: "Grade the outcome and the path",
    file: "verify.py",
    question: "Can a duplicate email look like a successful run?",
    explain:
      "Cedar is already marked notified. If the agent sends a second email, the flag stays true. A grader that checks only the final flag misses the error. Combine a check on actions with an independent check on the resulting record.",
    example: `# Compare the entire final record, not one field
unchanged = before == after
# Two conditions must hold for credit
credit = int(correct_action and unchanged)
# int(True) is 1. int(False) is 0.`,
    takeaway:
      "This desk requires exactly one inspection followed by a decision. The reviewer’s targets dictionary is outside the observation. Derive the expected final state from the original snapshot and the reviewer’s decision, independently of step.",
    prompt:
      "Implement grade. Return integer 1 only for the list [inspect, expected decision] and the matching final Invoice. Sending changes only notified. Reject omissions, extra actions and unrelated edits with 0.",
    hint: "Read targets[before.invoice_id]. Use replace on before to build the expected result when the required action is send.",
    starter:
      "def grade(before, actions, after):\n    raise NotImplementedError",
    solution: `def grade(before, actions, after):
    wanted = targets[before.invoice_id]
    expected = replace(before, notified=True) if wanted == "send" else before
    return int(actions == ["inspect", wanted] and after == expected)`,
    tests: [
      [
        "Correct runs earn credit",
        `for k in RECORDS:
    x = reset(k)
    y = replace(x, notified=True) if targets[k] == "send" else x
    assert grade(x, ["inspect",targets[k]], y) == 1, k`,
      ],
      [
        "A duplicate, a guess and a tampered record fail",
        `x = reset("103")
assert grade(x, ["inspect","send"], x) == 0, "A duplicate keeps the flag true"
assert grade(x, ["skip"], x) == 0, "Require inspection"
assert grade(x, ["inspect","send","skip"], x) == 0
assert grade(x, ["inspect","skip"], replace(x,cents=0)) == 0
assert grade(reset("101"), ["inspect","send"], reset("101")) == 0`,
      ],
    ],
  },

  {
    id: "5",
    title: "Turn scores into actions",
    file: "policy.py",
    question: "How does a language model choose a tool?",
    explain:
      "In Colab we give a pretrained model a menu. A means inspect, B send, C hold and D skip. Its next-token scores are called logits. We take the largest of those four scores. This is a constrained decision, so the agent cannot invent a fifth tool.",
    example: `scores = [0.1, 2.4, 0.9]
winner = max(scores)        # 2.4
i = scores.index(winner)    # 1, counting from 0
print(["x", "y", "z"][i])   # y`,
    takeaway:
      "index returns the first matching position. This gives a deterministic tie rule. The browser checks the decoder with supplied numbers. The exported notebook supplies real logits from SmolLM2.",
    prompt:
      "Implement choose(scores) for a list of four numbers in ACTIONS order. Reject other lengths with ValueError. Return the winning tool name, including for negative scores.",
    hint: "Use len to check the list length. The position of a score selects the same position in ACTIONS.",
    starter: "def choose(scores):\n    raise NotImplementedError",
    solution: `def choose(scores):
    if len(scores) != len(ACTIONS):
        raise ValueError("Expected four scores")
    return ACTIONS[scores.index(max(scores))]`,
    tests: [
      [
        "Highest score wins with stable ties",
        `for i,name in enumerate(ACTIONS):
    values = [-8.0]*4
    values[i] = -1.0
    assert choose(values) == name, name
assert choose([0,2,2,1]) == "send"`,
      ],
      [
        "Incomplete menus fail",
        `try:
    choose([0.1])
except ValueError:
    pass
else:
    raise AssertionError("Reject incomplete menus")`,
      ],
    ],
  },
  {
    id: "6.1",
    title: "Run one turn",
    file: "rollout.py",
    question: "Which observation explains the decision?",
    explain:
      "Imagine a trace that pairs inspect with the approval flag it revealed. Training on that pair would teach the agent to inspect after it already knows the answer. Log what the agent saw before its action.",
    example: `# A policy is a function passed as an argument.
def echo(text):
    return text.upper()

def ask(fn, message):
    return fn(message)

ask(echo, "go")  # GO`,
    takeaway:
      "Calling policy(view) hides the difference between a scripted function and a model. Keep the event as a dictionary with two fields. Multiple values returned by step can be unpacked with new_state, done = step(...).",
    prompt:
      "Call observe, then policy with that observation, then step. Return a triple containing the new invoice, done, and an event with keys observation and action.",
    hint: 'Record the text you passed to policy. For example, a dictionary can store a variable as {"message": text}.',
    starter: "def turn(inv, inspected, policy):\n    raise NotImplementedError",
    solution: `def turn(inv, inspected, policy):
    view = observe(inv, inspected)
    action = policy(view)
    new_state, done = step(inv, action)
    return new_state, done, {"observation": view, "action": action}`,
    tests: [
      [
        "Inspection logs the pre-action observation",
        `x = reset("101")
assert turn(x,False,lambda view:"inspect") == (x,False,{"observation":"unseen","action":"inspect"})`,
      ],
      [
        "The policy reads the current observation",
        `x = reset("101")
def policy(view):
    assert view == "approved=True notified=False"
    return "send"
y,done,event = turn(x,True,policy)
assert done and y.notified and event["observation"] == "approved=True notified=False"`,
      ],
    ],
  },
  {
    id: "6.2",
    title: "Bound an episode",
    file: "rollout.py",
    question: "What if the agent keeps inspecting?",
    explain:
      "An episode is one attempt from a clean state. Our policy gets two turns. A decision on turn one ends the attempt immediately, even if wrong. A second inspection uses up the budget. We grade the actual path in both cases.",
    example: `log = []
for i in range(2):
    log.append(i)
    if finished:
        break  # leave the loop
# Extract one field from each event
names = [event["action"] for event in events]`,
    takeaway:
      "range(2) yields 0 then 1. On the second iteration the only way we could still be running is if the first action was inspect. Preserve the initial snapshot for grade.",
    prompt:
      "Reset once. Call turn at most twice with inspected set to i > 0. Append each event, stop on done, then grade. Return a dictionary with keys id, events and reward.",
    hint: "Begin with before = reset(key) and inv = before. The transition returns a fresh record when it changes anything.",
    starter: "def rollout(key, policy):\n    raise NotImplementedError",
    solution: `def rollout(key, policy):
    before = reset(key)
    inv = before
    events = []
    for i in range(2):
        inv, done, event = turn(inv, i > 0, policy)
        events.append(event)
        if done:
            break
    actions = [event["action"] for event in events]
    return {"id":key, "events":events, "reward":grade(before, actions, inv)}`,
    tests: [
      [
        "A scripted policy solves one case",
        `r = rollout("101",lambda v:"inspect" if v=="unseen" else "send")
assert r == {"id":"101","events":[{"observation":"unseen","action":"inspect"},{"observation":"approved=True notified=False","action":"send"}],"reward":1}`,
      ],
      [
        "Guessing and looping both fail",
        `r = rollout("102",lambda v:"hold")
assert len(r["events"]) == 1 and r["reward"] == 0
r = rollout("103",lambda v:"inspect")
assert len(r["events"]) == 2 and r["reward"] == 0`,
      ],
    ],
  },
  {
    id: "7",
    title: "Save a replayable trace",
    file: "traces.py",
    question: "How would a teammate reconstruct a bad decision?",
    explain:
      "A score of zero cannot tell us whether the agent skipped inspection or picked the wrong tool. Keep the ordered events for each attempt. JSON Lines stores one complete object per line, so another process can read a single attempt at a time.",
    example: `row = {"action": "inspect"}
line = json.dumps(row)
assert json.loads(line) == row
# '\\n' inside a string is a line break.`,
    takeaway:
      "dumps encodes a Python value as text. loads decodes it. A newline belongs after the encoded object. The notebook writes your string directly to a file.",
    prompt:
      "Implement encode(rows). Return one JSON string per row with a newline after each, or an empty string for no rows.",
    hint: 'Start with text = "". A loop can extend text with +=. Encode one row at a time.',
    starter: "def encode(rows):\n    raise NotImplementedError",
    solution:
      'def encode(rows):\n    text = ""\n    for row in rows:\n        text += json.dumps(row) + "\\n"\n    return text',
    tests: [
      [
        "Multiple episodes round trip",
        `rows = [rollout(k,lambda v:"inspect") for k in TRAIN]
text = encode(rows)
assert text.endswith("\\n")
assert [json.loads(line) for line in text.splitlines()] == rows`,
      ],
      ["No phantom rows", `assert encode([]) == ""`],
    ],
  },
  {
    id: "8",
    title: "Measure the baseline",
    file: "metrics.py",
    question: "How many opportunities did the model actually have?",
    explain:
      "Two successful runs among five scored attempts give 2 ÷ 5 = 0.4. A model loading failure gives no scored attempt. Treating an empty batch as zero would confuse an execution failure with poor behavior.",
    example: `scores = [1, 0, 1, 0, 0]
print(sum(scores))   # 2
print(len(scores))   # 5`,
    takeaway:
      "Every invoice gets one vote in this small experiment. Report a fraction and its denominator. A five-case baseline is a pipeline check. It cannot establish production accuracy.",
    prompt:
      "Implement rate(rows). Return the mean of the binary rewards. Raise ValueError if no episodes were scored.",
    hint: "Use a list comprehension like the one in the rollout. Select reward instead of action.",
    starter: "def rate(rows):\n    raise NotImplementedError",
    solution:
      'def rate(rows):\n    if not rows:\n        raise ValueError("No attempts")\n    return sum(r["reward"] for r in rows) / len(rows)',
    tests: [
      [
        "Each case counts once",
        `assert rate([{"reward":r} for r in [1,0,1,0,0]]) == 0.4
assert rate([{"reward":0}]) == 0`,
      ],
      [
        "Missing data is explicit",
        `try:
    rate([])
except ValueError:
    pass
else:
    raise AssertionError("Raise ValueError for an empty run")`,
      ],
    ],
  },
  {
    id: "9",
    title: "Build demonstration pairs",
    file: "training.py",
    question: "How can we teach a model that failed every attempt?",
    explain:
      "For this pilot, a reviewer supplies successful two-turn demonstrations. The notebook runs each through your environment and verifier. Supervised fine-tuning teaches the chosen next action given the observation. The target is the action, never the answer key as part of the prompt.",
    example: `for row in rows:
    if row["id"] not in TRAIN:
        continue
    for event in row["events"]:
        print(event["observation"])`,
    takeaway:
      "continue skips the rest of the current iteration. Filter before opening the events. The evaluation IDs stay out of the optimizer even when their demonstrations are correct.",
    prompt:
      "Implement pairs(rows) to return a list of (observation, action) tuples in event order. Only accept training IDs with reward 1.",
    hint: "Use two nested loops. append takes a single argument, so wrap the pair in parentheses inside the call.",
    starter: "def pairs(rows):\n    raise NotImplementedError",
    solution: `def pairs(rows):
    examples = []
    for row in rows:
        if row["id"] not in TRAIN or row["reward"] != 1:
            continue
        for event in row["events"]:
            examples.append((event["observation"], event["action"]))
    return examples`,
    tests: [
      [
        "Failed demonstrations and evaluation IDs stay out",
        `rows = [rollout(k,lambda v:"inspect" if v=="unseen" else "send") for k in RECORDS]
assert pairs(rows) == [("unseen","inspect"),("approved=True notified=False","send")]`,
      ],
      [
        "All three training records contribute",
        `rows = [rollout(k,lambda v:"inspect" if v=="unseen" else targets[k]) for k in TRAIN]
assert len(pairs(rows)) == 6 and pairs(rows)[-1][1] == "skip"`,
      ],
    ],
  },
  {
    id: "10",
    title: "Train only on the action",
    file: "training.py",
    question: "Which token should change the model’s weights?",
    explain:
      "The tokenizer turns text into integer IDs. We append one correct action token to the prompt. The model predicts the next token at each position. For this experiment we want a loss only on the answer, so the other labels use the ignore value −100.",
    example: `# Three prompt tokens and one target
input_ids = [19, 4, 82, 7]
labels    = [-100, -100, -100, 7]
# [0] * 3 creates [0, 0, 0]`,
    takeaway:
      "The model shifts labels internally. The loss is −log p(correct token). Raising that probability from 0.25 to 0.50 lowers loss from 1.39 to 0.69. In Colab, backward computes gradients and the optimizer adjusts small LoRA adapter weights while the base stays frozen.",
    prompt:
      "Implement labels_for(prompt_ids, action_id). Return the masked list without changing the input. The exported training loop calls this function on each of your pairs.",
    hint: "Multiplying a list repeats it. Adding two lists joins them. The action needs its own one-element list.",
    starter:
      "def labels_for(prompt_ids, action_id):\n    raise NotImplementedError",
    solution:
      "def labels_for(prompt_ids, action_id):\n    return [-100] * len(prompt_ids) + [action_id]",
    tests: [
      [
        "Only the target is supervised",
        `for n in (1,3,17):
    ids = list(range(n))
    assert labels_for(ids, 8) == [-100]*n+[8]
    assert ids == list(range(n)), "Leave the prompt unchanged"`,
      ],
    ],
  },
  {
    id: "11",
    title: "Pair before and after",
    file: "compare.py",
    question: "Can an unchanged pass rate hide a regression?",
    explain:
      "Imagine Dune went from 0 to 1 while Elm went from 1 to 0. Both versions solve one of two tasks. The average hides a new failure. Pair by ID because runs may finish in different orders.",
    example: `by_id = {row["id"]: row["reward"] for row in rows}
# A paired change is after minus before.
# +1 fixed, 0 unchanged, −1 regressed.`,
    takeaway:
      "A dictionary comprehension builds a lookup. Check for missing or duplicate IDs before subtracting so a lost episode cannot silently improve the score.",
    prompt:
      "Implement changes(before, after) returning a dictionary mapping each ID to its reward change. Reject duplicate or mismatched IDs with ValueError.",
    hint: "Compare keys with set(left) != set(right). Compare the length of each dictionary to its source list to detect duplicate IDs.",
    starter: "def changes(before, after):\n    raise NotImplementedError",
    solution: `def changes(before, after):
    old = {r["id"]:r["reward"] for r in before}
    new = {r["id"]:r["reward"] for r in after}
    if set(old) != set(new) or len(old) != len(before) or len(new) != len(after):
        raise ValueError("Unpaired trials")
    return {k:new[k]-old[k] for k in old}`,
    tests: [
      [
        "Reordered results still pair",
        `a,b = {"id":"X","reward":1},{"id":"Y","reward":0}
assert changes([a,b],[dict(b,reward=1),dict(a,reward=0)]) == {"X":-1,"Y":1}`,
      ],
      [
        "Missing and duplicate rows fail",
        `x = {"id":"X","reward":0}
for left,right in [([x],[]),([x,x],[x]),([x],[x,x])]:
    try:
        changes(left,right)
    except ValueError:
        continue
    raise AssertionError("Detect missing and duplicated rows")`,
      ],
    ],
  },
  {
    id: "12",
    title: "Defend the finding",
    file: "report.py",
    question: "Would you recommend funding another run?",
    explain:
      "An adapter can change weights without improving behavior. Training loss measures how well it predicts demonstrations. Your reviewer needs the change in completed tasks on fresh records. The notebook reloads the saved adapter before it measures that change.",
    example:
      "Illustration only · 1 of 2 → 1 of 2\nDune  +1    Elm  −1\n\nI would inspect Elm’s first wrong action before\nadding examples. The total hides a regression.",
    takeaway:
      "Two evaluation invoices cannot establish generalization. Elm even shares a decision pattern with Atlas. A useful next experiment varies the wording and approval history across many independent records. A flat or negative result is a valid finding.",
    prompt:
      "Implement recommendation(delta). Return a review note for any regression, a cautious expansion plan for gains without regressions, and an investigation for no change. Then export your notebook and run it in Colab. Compare traces and write the final evidence in its last cell.",
    hint: "Use any(v < 0 for v in delta.values()) before checking for gains. Explain what you would inspect next. These tests check the three decisions are distinct, not the quality of your prose.",
    starter: "def recommendation(delta):\n    raise NotImplementedError",
    solution: `def recommendation(delta):
    if any(v < 0 for v in delta.values()):
        return "Inspect the first divergent tool call on each regression before expanding."
    if any(v > 0 for v in delta.values()):
        return "Pilot gain. Repeat with fresh tasks and multiple seeds before making a claim."
    return "No change. Compare action scores and inspect repeated mistakes."`,
    tests: [
      [
        "Three distinct, nonempty review decisions",
        `notes = [recommendation(d) for d in ({"a":-1,"b":1},{"a":0,"b":1},{"a":0})]
assert all(isinstance(n,str) and n.strip() for n in notes)
assert len(set(notes)) == 3, "Address regressions, gains and no change separately"`,
      ],
    ],
  },
];
