import test from "node:test";
import assert from "node:assert/strict";
import { startup } from "../src/content/tracks/idle-startup";
test("Every clause is authored and every requirement maps to a local concept", () => {
  const ids = new Set<string>(),
    names = new Set<string>();
  for (const c of startup.concepts) {
    assert(c.requires.every((id) => ids.has(id)));
    assert(!ids.has(c.id) && !names.has(c.concept_name));
    ids.add(c.id);
    names.add(c.concept_name);
    for (const r of c.clauses) {
      assert(/[a-z]/i.test(r.clause));
      assert(!["Literal", "Symbol", "Name or keyword"].includes(r.construct));
      assert(r.consequence.length > 40);
    }
    assert(c.failure && c.interview && c.explain && c.rubric.every(Boolean));
  }
  assert.equal(startup.queue.length, 5);
  for (const t of startup.queue) {
    assert(
      t.concepts.length >= 2 && t.concepts.every((name) => names.has(name)),
    );
    assert(
      !/pgxpool|pg_isready|\.Close\(|:=|mkdir|go mod|os\.Getenv|\.Ping\(/.test(
        t.task + t.supplied + t.incident,
      ),
    );
  }
  for (const c of startup.boss.criteria)
    assert(c.coveredBy.length && c.coveredBy.every((name) => names.has(name)));
});
