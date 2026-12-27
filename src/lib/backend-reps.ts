export const skills = [
  "Domain models",
  "State transitions",
  "Validation",
  "Aggregation",
  "Integrated workflow",
] as const;
export type Scenario = {
  entity: string;
  action: string;
  initial: string;
  final: string;
  metric: string;
  limit: number;
};
const domains = [
  ["Expense", "approve", "submitted", "approved", "cents", 5000],
  ["Shipment", "dispatch", "packed", "dispatched", "grams", 3000],
  ["Evaluation", "start", "queued", "running", "tokens", 8192],
  ["Reservation", "confirm", "held", "confirmed", "seats", 8],
  ["Transfer", "settle", "pending", "settled", "cents", 10000],
  ["Export", "publish", "staged", "published", "rows", 2500],
  ["Ticket", "assign", "open", "assigned", "hours", 24],
  ["Batch", "release", "reviewed", "released", "items", 500],
] as const;
export function scenario(index: number): Scenario {
  const [entity, action, initial, final, metric, limit] =
    domains[index % domains.length];
  return {
    entity,
    action,
    initial,
    final,
    metric,
    limit: limit * (1 + (Math.floor(index / domains.length) % 5)),
  };
}
const reserved = new Set(
  "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield id status self solve dataclass str int list dict type ValueError".split(
    " ",
  ),
);
export function validScenario(value: unknown): value is Scenario {
  if (!value || typeof value !== "object") return false;
  const { entity, action, initial, final, metric, limit } = value as Scenario;
  return (
    typeof entity === "string" &&
    /^[A-Z][a-z]{2,18}$/.test(entity) &&
    [action, initial, final, metric].every(
      (s) => typeof s === "string" && /^[a-z][a-z_]{1,18}$/.test(s),
    ) &&
    [entity, action, metric].every((s) => !reserved.has(s)) &&
    new Set([initial, final, action, metric]).size === 4 &&
    ![metric, action].includes(entity.toLowerCase() + "_id") &&
    Number.isSafeInteger(limit) &&
    limit >= 2 &&
    limit <= 1000000
  );
}
export function buildRep(skill: number, d: Scenario) {
  if (!validScenario(d)) throw Error("Invalid domain");
  const { entity: E, action: a, initial: x, final: y, metric: m, limit: n } = d;
  const e = E.toLowerCase(),
    id = e + "_id",
    fn = "total_" + m;
  const article = /^[aeiou]/.test(e) ? "an " : "a ";
  const checks: { name: string; code: string }[] = [];
  function check(name: string, code: string) {
    checks.push({ name, code });
  }
  const model = `@dataclass\nclass ${E}:\n    ${id}: str\n    ${m}: int\n    status: str = "${x}"`;
  const heading = "from dataclasses import dataclass\n\n\n";
  let starter = "",
    title = "",
    contract = "",
    rules: string[] = [];
  const make = (amount: number, state = x) =>
    `item = ${E}("a1", ${amount}, "${state}")\n`;
  const valid = `item.${a}()\nassert item.status == "${y}", f"Got {item.status!r}"\nassert item.${id} == "a1" and item.${m} == ${n}, "Unrelated fields changed"`;
  function rejected(amount: number, status: string) {
    return (
      make(amount, status) +
      `try:\n    item.${a}()\nexcept ValueError:\n    assert (item.${id}, item.${m}, item.status) == ("a1", ${amount}, "${status}"), "Rejected operation changed the record"\nelse:\n    raise AssertionError("Expected ValueError")`
    );
  }
  if (skill === 0) {
    title = "Model " + article + e + " record";
    contract = E + "(" + id + ", " + m + ", status)";
    starter = heading;
    rules = [
      `Define a dataclass named ${E} with fields in this order: ${id} (str), ${m} (int), status (str).`,
      `Require the first two fields. Default status to "${x}".`,
      "Allow an explicit status and keep each instance independent.",
    ];
    check(
      "Dataclass and field types",
      `from dataclasses import fields, is_dataclass\nassert is_dataclass(${E}), "Use @dataclass"\nassert [(f.name, getattr(f.type,'__name__',f.type)) for f in fields(${E})] == [("${id}","str"),("${m}","int"),("status","str")], "Check field order and annotations"`,
    );
    check(
      "Required inputs",
      `from inspect import signature, Parameter\nassert all(signature(${E}).parameters[k].default is Parameter.empty for k in ["${id}","${m}"]), "First two fields must be required"`,
    );
    check(
      "Default status",
      `assert ${E}("a", 1).status == "${x}", "Expected ${x}"`,
    );
    check(
      "Explicit status and independent records",
      make(n, y) +
        `other = ${E}("b", 0)\nassert (item.${id},item.${m},item.status,other.status)==("a1",${n},"${y}","${x}"), "Check constructor values"`,
    );
  } else if (skill === 2) {
    const f = "validate_" + m;
    title = "Validate " + e + " " + m;
    contract = f + "(value: int) -> int";
    starter = `def ${contract}:\n    pass`;
    rules = [
      `Return the original integer when it is between 1 and ${n}, inclusive.`,
      "Raise ValueError for out-of-range integers.",
      "Raise TypeError for every other type, including booleans. Do not coerce inputs.",
    ];
    for (const v of new Set([1, n, Math.ceil(n / 2)]))
      check(
        "Accept " + v,
        `result = ${f}(${v})\nassert type(result) is int and result == ${v}, f"Got {result!r}"`,
      );
    for (const [v, err] of [
      ["-1", "ValueError"],
      ["0", "ValueError"],
      [String(n + 1), "ValueError"],
      ["True", "TypeError"],
      ["'1'", "TypeError"],
      ["1.0", "TypeError"],
    ])
      check(
        "Reject " + v,
        `try:\n    ${f}(${v})\nexcept ${err}:\n    pass\nelse:\n    raise AssertionError("Expected ${err}")`,
      );
  } else if (skill === 3) {
    title = "Total " + y + " " + e + " records";
    contract = fn + "(records: list[" + E + "]) -> dict[str, int]";
    starter = heading + model + "\n\n\ndef " + contract + ":\n    pass";
    rules = [
      `Include only records with status "${y}".`,
      `Sum ${m} by ${id}. Keep zero totals. Return an empty dict when nothing qualifies.`,
      "Leave the input list and records unchanged.",
    ];
    for (const [label, records, want] of [
      ["Empty input", "", "{}"],
      ["Skip other states", `${E}("a", 7)`, "{}"],
      [
        "Combine duplicate IDs",
        `${E}("a", 3, "${y}"), ${E}("a", 2, "${y}"), ${E}("a", 9)`,
        '{"a":5}',
      ],
      [
        "Separate IDs and keep zero",
        `${E}("b", 0, "${y}"), ${E}("a", ${n}, "${y}")`,
        `{"a":${n},"b":0}`,
      ],
    ]) {
      check(
        label,
        `from copy import deepcopy\nrecords = [${records}]\nbefore = deepcopy(records)\nresult = ${fn}(records)\nassert result == ${want}, f"Got {result!r}"\nassert records == before, "Input changed"`,
      );
    }
  } else {
    const integrated = skill === 4;
    title =
      a[0].toUpperCase() +
      a.slice(1) +
      " " +
      (integrated ? "a validated " : article) +
      e;
    contract = E + "." + a + "()";
    starter =
      heading +
      (integrated
        ? ""
        : model + "\n\n    def " + a + "(self) -> None:\n        pass");
    rules = [
      ...(integrated
        ? [
            `Build a dataclass with ${id}: str, ${m}: int and status: str (default "${x}"), in that order.`,
            `In the method, accept only integer ${m} between 1 and ${n}. Reject booleans.`,
          ]
        : []),
      `Change status from "${x}" to "${y}" in place. Leave all other fields unchanged.`,
      "Raise ValueError on any invalid operation. Leave the record unchanged, including on repeat calls.",
    ];
    if (integrated)
      check(
        "Dataclass and default state",
        `from dataclasses import is_dataclass\nassert is_dataclass(${E}) and ${E}("a", 1).status == "${x}", "Check dataclass and default"`,
      );
    check(x + " → " + y, make(n) + valid);
    check(
      "Reject a repeat call",
      make(n) + valid + "\n" + rejected(n, y).split("\n").slice(1).join("\n"),
    );
    check(
      "Reject an unknown state",
      rejected(n, "invalid_state" === x ? "missing" : "invalid_state"),
    );
    check(
      "Accept another valid record",
      make(1) +
        `item.${a}()\nassert item.status == "${y}" and item.${m} == 1, "Check resulting state"`,
    );
    if (integrated)
      for (const v of ["0", String(n + 1), "True", "'1'"])
        check(
          "Reject " + m + " = " + v,
          rejected(0, x).replaceAll(", 0,", ", " + v + ","),
        );
  }
  return { title, contract, rules, starter, checks, file: e + ".py" };
}
