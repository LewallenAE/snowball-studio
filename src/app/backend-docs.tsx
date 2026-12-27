import type { Scenario } from "../lib/backend-reps";
import styles from "./backend-lab.module.css";

const docs = {
  fields: ["@dataclass", "library/dataclasses.html#dataclasses.dataclass"],
  method: ["Methods and self", "tutorial/classes.html#method-objects"],
  raise: ["raise", "tutorial/errors.html#raising-exceptions"],
  type: ["type()", "library/functions.html#type"],
  bool: ["bool", "library/functions.html#bool"],
  range: ["Chained comparisons", "library/stdtypes.html#comparisons"],
  get: ["dict.get()", "library/stdtypes.html#dict.get"],
  loop: ["for loops", "tutorial/controlflow.html#for-statements"],
  errors: ["TypeError vs ValueError", "library/exceptions.html#TypeError"],
} as const;

type Lookup = { links: (keyof typeof docs)[]; tip: string };

export function BackendDocs({skill, domain}: {skill: number; domain: Scenario}) {
  const {entity, action, metric, limit, initial} = domain;
  const id = entity.toLowerCase() + "_id";
  const fields: Lookup = {
    links: ["fields"],
    tip: `Find the InventoryItem example. Compare a required field with one that has a default. Which pattern fits ${id} and which fits status?`,
  };
  const method: Lookup = {
    links: ["method"],
    tip: `Look for x.f(). When you call ${action}(), how does the method know which ${entity} to update?`,
  };
  const reject: Lookup = {
    links: ["raise"],
    tip: `Find the raise statement. If status is no longer "${initial}", where must the exception happen to keep the record unchanged?`,
  };
  const types: Lookup = {
    links: ["type", "bool"],
    tip: "Search for “subclass” under bool. Why does isinstance(True, int) pass? Compare type(True) with type(1).",
  };
  const bounds: Lookup = {
    links: ["range"],
    tip: `Find the chained comparison example. Which operators include both 1 and ${limit}?`,
  };
  const groups: Lookup[][] = [
    [fields, {links:["method"], tip:`Look for self. How can two ${entity} instances keep different status values?`}],
    [method, reject],
    [types, bounds, {links:["errors","raise"], tip:`Compare a string with an integer above ${limit}. Which input has the wrong type and which has the wrong value?`}],
    [
      {links:["loop"], tip:`Find the example that creates a new collection. How can you filter by status without changing the input records?`},
      {links:["get"], tip:`Look up the default argument. When a new ${id} appears, what should the total be before adding its ${metric}?`},
    ],
    [fields, types, bounds, method, reject],
  ];
  return (
    <section aria-label="Python documentation" className={styles.docs}>
      <strong>Python docs</strong>
      {groups[skill].map(({links, tip}) => (
        <div key={links[0]}>
          {links.map(key => (
            <a key={key} href={"https://docs.python.org/3/" + docs[key][1]}
               target="_blank" rel="noopener noreferrer">
              {docs[key][0]} <span aria-hidden="true">↗</span>
            </a>
          ))}
          <div>{tip}</div>
        </div>
      ))}
    </section>
  );
}
