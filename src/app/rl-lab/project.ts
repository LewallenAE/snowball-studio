import { lessons, provided } from "./lessons";

export const controlRun = `def control_rows():
    rows = []
    for key in RECORDS:
        def reviewer(view):
            return "inspect" if view == "unseen" else targets[key]
        row = rollout(key, reviewer)
        assert row["reward"] == 1, f"Reviewer failed {key}"
        assert rollout(key, lambda _: "inspect")["reward"] == 0, "Loop should fail"
        rows.append(row)
    return rows

controls = control_rows()
assert len(pairs(controls)) == 6, "Expect exactly six training pairs"
print("Reviewer controls · scripted, no model calls")
print(encode(controls))`;

export function projectPython(drafts: string[]) {
  return [provided, ...drafts, controlRun].join("\n\n") + "\n";
}

export const modelSetup = `from pathlib import Path
import shutil
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM, set_seed
from peft import LoraConfig, PeftModel, get_peft_model

set_seed(17)
MODEL = "HuggingFaceTB/SmolLM2-360M-Instruct"
device = "cuda" if torch.cuda.is_available() else "cpu"
dtype = torch.bfloat16 if device == "cuda" and torch.cuda.is_bf16_supported() else torch.float32
out = Path("billing-results")
out.mkdir(exist_ok=True)
tok = AutoTokenizer.from_pretrained(MODEL)

def load_base():
    return AutoModelForCausalLM.from_pretrained(MODEL, dtype=dtype).to(device)

base = load_base()
print(MODEL, device, dtype)
codes = [tok.encode(c, add_special_tokens=False) for c in "ABCD"]
assert all(len(ids)==1 for ids in codes), "Each menu option needs one token"
menu = [ids[0] for ids in codes]

def prompt_ids(view):
    message = instructions.strip() + "\\nA inspect | B send | C hold | D skip\\nObservation: " + view
    message += "\\nReturn just the next tool letter."
    text = tok.apply_chat_template([{"role":"user","content":message}], tokenize=False, add_generation_prompt=True)
    return tok.encode(text, add_special_tokens=False)`;

export const baseline = `def evaluate(model, filename):
    model.eval()
    decisions = []
    @torch.no_grad()
    def policy(view):
        x = torch.tensor([prompt_ids(view)],device=device)
        scores = model(input_ids=x).logits[0,-1,menu].float().tolist()
        decisions.append(dict(zip(ACTIONS, scores)))
        return choose(scores)

    rows = [rollout(k,policy) for k in EVAL]
    scores = iter(decisions)
    for row in rows:
        for event in row["events"]:
            event["logits"] = next(scores)
    (out/filename).write_text(encode(rows),encoding="utf-8")
    print(encode(rows))
    print("Pass rate",rate(rows),"over",len(rows),"reserved records")
    return rows

before = evaluate(base, "before.jsonl")`;

export const train = `examples = pairs(controls)
assert len(examples) == 6
(out/"demonstrations.jsonl").write_text(encode([r for r in controls if r["id"] in TRAIN]),encoding="utf-8")
config = LoraConfig(r=8, lora_alpha=16, target_modules=["q_proj","v_proj"],task_type="CAUSAL_LM")
model = get_peft_model(base,config)
model.print_trainable_parameters()
model.train()
trainable = [p for p in model.parameters() if p.requires_grad]
initial = [p.detach().clone() for p in trainable]
optimizer = torch.optim.AdamW(trainable,lr=0.0005,weight_decay=0)
losses = []
for epoch in range(3):
    for view, action in examples:
        ids = prompt_ids(view)
        target = menu[ACTIONS.index(action)]
        inputs = torch.tensor([ids + [target]],device=device)
        labels = torch.tensor([labels_for(ids,target)],device=device)
        optimizer.zero_grad()
        loss = model(input_ids=inputs,labels=labels,use_cache=False).loss
        assert torch.isfinite(loss), "Non-finite training loss"
        loss.backward()
        torch.nn.utils.clip_grad_norm_(trainable,1.0)
        optimizer.step()
        losses.append(loss.item())
    print("Epoch",epoch+1,"mean loss",sum(losses[-6:])/6,flush=True)

changed = sum(not torch.equal(p,q) for p,q in zip(initial,trainable))
assert changed, "No weight updates"
print(changed, "adapter tensors changed")
model.save_pretrained(out/"adapter")`;

export const compare = `reloaded = PeftModel.from_pretrained(load_base(),out/"adapter")
after = evaluate(reloaded, "after.jsonl")
delta = changes(before,after)
report = dict(model=MODEL, seed=17, train=TRAIN, evaluation=EVAL,
              baseline=rate(before), trained=rate(after), changes=delta,
              losses=losses, updated_tensors=changed, next_step=recommendation(delta))
(out/"report.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
print("Pass rate",report["baseline"],"→",report["trained"])
print("Per-record changes",delta)
print(report["next_step"])`;

export function notebook(drafts: string[]) {
  const md = (source: string) => ({
    cell_type: "markdown",
    metadata: {},
    source,
  });
  const py = (source: string) => ({
    cell_type: "code",
    execution_count: null,
    metadata: {},
    outputs: [],
    source,
  });
  return JSON.stringify(
    {
      nbformat: 4,
      nbformat_minor: 4,
      metadata: {
        kernelspec: {
          display_name: "Python 3",
          name: "python3",
          language: "python",
        },
        accelerator: "GPU",
      },
      cells: [
        md(
          "# Billing desk · Can an agent learn when to send? \nUse a fresh Colab runtime. Choose a GPU if available. Your drafts appear below exactly as exported. Complete unfinished functions before running the model. Re-run from a fresh runtime after edits. The first checks use scripted controls. Model inference and training start only after those pass.",
        ),
        py(provided),
        ...lessons.flatMap((l, i) => [
          md("## " + l.id + " · " + l.title + "\n" + l.prompt),
          py(drafts[i]),
          py(
            l.tests.map(([name, code]) => "# " + name + "\n" + code).join("\n"),
          ),
        ]),
        md(
          "## Check the harness\nA reviewer supplies known correct actions. Repeated inspection must fail. Neither control is a model score.",
        ),
        py(controlRun),
        md(
          "## Load the base policy\nThe tokenizer converts your instructions and observation to token IDs. The model produces a logit for each possible next token. Restrict the choice to four single-token tool codes. Never put targets in the prompt.",
        ),
        py("%pip -q install 'transformers>=5.0,<6' 'peft>=0.18,<1' accelerate"),
        py(modelSetup),
        md(
          "## Record the baseline\nRun one greedy episode per reserved invoice. Read the first decision in each trace before training.",
        ),
        py(baseline),
        md(
          "## Supervised post-training\nThree training invoices give six verified observation-action pairs. LoRA adds low-rank trainable matrices to attention projections. The original model stays frozen. Each update clears old gradients, computes next-token loss, backpropagates and steps the optimizer. This is imitation learning, not a policy gradient update.",
        ),
        py(train),
        md(
          "## Reopen the checkpoint\nUse a fresh base model with the saved adapter. Keep instructions, decoding, grader and invoice IDs fixed.",
        ),
        py(compare),
        md(
          "## Research memo\nRecord the measured fractions and first divergent action. If nothing changed, say so. Which cases repeat training patterns? Which new records would distinguish memorization from transfer? Two reserved cases are a smoke test. They cannot establish generalization.",
        ),
        py(
          'memo = """Write your findings here before downloading."""\n(out/"memo.md").write_text(memo,encoding="utf-8")\narchive = shutil.make_archive("billing-results","zip",out)\nfrom google.colab import files\nfiles.download(archive)',
        ),
      ],
    },
    null,
    2,
  );
}
