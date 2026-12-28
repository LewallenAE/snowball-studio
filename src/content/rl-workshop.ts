const spec = (subject: string, queue: string, count = 1) =>
  JSON.stringify(
    {
      start: { unassigned_id: subject },
      handoff: { record_id: subject, queue_id: queue, exact_count: count },
    },
    null,
    2,
  );

export const taskExample = spec("R17", "cardiology");

export const toolExample = `from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

class ReferralToolCall(BaseModel):
    model_config = ConfigDict(extra="forbid")
    record_id: str = Field(min_length=1)
    action: Literal["lookup", "route"]

request = ReferralToolCall(record_id="R17", action="route")
assert request.action == "route"`;

function checkSpec(source: string, id: string, queue: string, count: number) {
  let actual;
  try {
    actual = JSON.parse(source);
  } catch {
    return [
      "Use valid JSON: double quotes, matching braces, and no trailing comma.",
    ];
  }
  const issues = [];
  if (actual?.start?.unassigned_id !== id)
    issues.push(`Start with the unassigned record ${id}.`);
  if (actual?.handoff?.record_id !== id)
    issues.push(`The handoff must name the exact record ${id}.`);
  if (actual?.handoff?.queue_id !== queue)
    issues.push(`The handoff must target the ${queue} queue.`);
  if (actual?.handoff?.exact_count !== count)
    issues.push(
      `Set exact_count to the number ${count}, not a string or minimum.`,
    );
  return issues;
}
export { checkSpec };

export function toolChecks(action: string) {
  return [
    {
      label: "A valid request is accepted",
      check: `assert TicketToolCall(ticket_id="T17", action="lookup").action == "lookup"`,
    },
    {
      label: "The required second action is accepted",
      check: `assert TicketToolCall(ticket_id="T17", action="${action}").action == "${action}"`,
    },
    ...[
      ["Reject an unlisted action", 'ticket_id="T17", action="delete"'],
      ["Reject an empty ticket ID", 'ticket_id="", action="lookup"'],
      [
        "Reject extra fields",
        'ticket_id="T17", action="lookup", expected_queue="billing"',
      ],
      ["Reject a missing ticket ID", 'action="lookup"'],
      [
        "Reject an action from the other variant",
        `ticket_id="T17", action="${action === "route" ? "review" : "route"}"`,
      ],
    ].map(([label, args]) => ({
      label,
      check: `from pydantic import ValidationError
try:
    TicketToolCall(${args})
    assert False, "Invalid request was accepted"
except ValidationError:
    pass`,
    })),
  ];
}

export const lessons = [
  {
    title: "Specify the task before writing code",
    why: "Start by deciding what should be true when the agent finishes. An agent saying “routed” is not evidence. For this task, verified success will mean one stored handoff for the exact record and queue.",
    path: "task-spec.json",
    example: taskExample,
    lines: [
      [
        "start.unassigned_id",
        "This is the record the environment starts with. Unassigned means no handoff exists yet, so a no-op cannot look like success.",
      ],
      [
        "handoff.record_id",
        "Check the full identifier, not a prefix. The next record could also begin with R17.",
      ],
      [
        "handoff.queue_id",
        "A handoff to the wrong team is a failure even if a write happened.",
      ],
      [
        "handoff.exact_count",
        "Exactly one, not at least one. Two records from a retry are not two successes.",
      ],
    ],
    docs: {
      title: "Defining a task",
      text: "A task instruction states what the agent should accomplish, while a verifier independently checks its output or resulting state. This JSON is Snowball’s planning artifact, not a Harbor configuration file. In Harbor you would give the instruction and test their required file locations.",
      example:
        "One R17 → cardiology handoff: pass.\nZero, two, or the wrong queue: fail.",
      href: "https://github.com/harbor-framework/docs/blob/main/guides/creating-tasks.mdx",
    },
    guided:
      "Write the same JSON contract for unassigned ticket T24. Success is exactly one handoff of T24 to billing. Keep the field names in the demo.",
    defense:
      "Why does “routed to billing” in the agent’s reply not count? What should happen if the stored state has two correct handoffs?",
    coaching:
      "The reply is a claim, not a read of persisted state. An independent check would reject two handoffs because the contract says exactly one, even if both went to the correct queue.",
    variation:
      "Same ticket, one changed constraint: the client moved charge disputes out of billing into disputes. Update the contract so a single handoff to disputes passes, and the old billing handoff does not.",
    mastery:
      "A client wants an internal agent to queue an unassigned invoice for review. Choose an example invoice and queue. Draft a task contract, explain what must be present afterward, and give two states that should fail. No code runner or database setup is required.",
    rubric: [
      "Starting state and target are explicit",
      "Success is observable outside the agent’s reply",
      "Failure examples actually violate the contract",
    ],
  },
  {
    title: "Constrain one tool call with Pydantic",
    why: "The task says what success looks like. The tool contract answers a different question: is this request shaped correctly before the harness acts? Receiving a valid request does not authorize it or prove its result.",
    path: "contracts.py · Python 3 + Pydantic 2",
    example: toolExample,
    lines: [
      [
        "Literal / imports",
        "Literal enumerates exact action values. BaseModel, ConfigDict and Field are imported from Pydantic, which validates those declarations at runtime.",
      ],
      [
        "class ReferralToolCall(BaseModel)",
        "A named class describes this one input contract. Constructing a BaseModel validates incoming values rather than letting a raw dict through.",
      ],
      [
        'ConfigDict(extra="forbid")',
        "Reject unexpected fields instead of silently ignoring them. This does not freeze attributes; frozen=True is a separate choice.",
      ],
      [
        "record_id: str = Field(min_length=1)",
        "Require a string with at least one character. This rejects an empty string, not whitespace or an unknown record ID.",
      ],
      [
        'action: Literal["lookup", "route"]',
        "Accept exactly these actions. Adding a third action is an explicit contract change, not an accident of accepting any string.",
      ],
      [
        "request = … / assert …",
        "Construct a valid request and check its action. A validation error at construction means no request object was created.",
      ],
    ],
    docs: {
      title: "Pydantic model validation",
      text: "BaseModel validates input; extra='forbid' rejects undeclared keys. Literal restricts allowed values. A successful parse does not prove the record exists or that the caller may route it.",
      example: 'action="route"   → accepted\naction="delete"  → rejected',
      href: "https://docs.pydantic.dev/latest/concepts/models/#extra-data",
    },
    guided:
      "Write a class TicketToolCall. Require a non-empty string ticket_id, restrict action to lookup or route, and reject undeclared keys.",
    defense:
      "What would silently ignoring unknown fields hide? Give one request this class accepts that the harness might still reject.",
    coaching:
      "An extra key can expose a caller or schema mismatch. A correctly shaped route request for an unknown ticket can pass validation but still be rejected by the harness after looking up the ticket.",
    variation:
      "Rebuild the same class for a client whose second allowed action is review instead of route. Keep lookup, ticket_id, and the same extra-field rule.",
    mastery:
      "An on-premises invoice assistant may look up an invoice and queue it for review. Write a small task spec and a Pydantic tool contract for it. Choose your own names, give one valid and one rejected request, and explain why a valid request still does not prove the invoice was queued.",
    rubric: [
      "Task outcome is checkable independently of the tool call",
      "The class enforces narrow action choices and rejects unrelated fields",
      "The accepted and rejected cases match the written rules",
      "The write-up distinguishes shape validation from execution and outcome",
    ],
  },
] as const;
