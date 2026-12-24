import assert from "node:assert/strict";
import test from "node:test";
import { sprintFileReference } from "../src/content/sprint-file-reference";
import { express } from "../src/content/tracks";

const code = (id: string) => {
  const lesson = express.find((x) => x.id === id);
  assert(lesson, id);
  return lesson.syntax;
};

test("each sprint reference shows a complete primary file with no duplicate file targets", () => {
  for (const { id, syntax } of express) {
    const { primary, related } = sprintFileReference(id, code);
    assert(primary.file && primary.source, id);
    assert(!related.some((x) => x.file === primary.file), id);
    assert.doesNotMatch(
      primary.source,
      /Paste the (?:worked|test|transaction)/,
    );
    if (primary.file.endsWith(".go"))
      assert.match(primary.source, /^package \w+/);
    for (const line of syntax
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean))
      assert(primary.source.includes(line), id + ": " + line);
  }
});

test("compose shows the entire locally runnable file, with all settings nested under db", () => {
  const full = sprintFileReference("compose", code).primary.source;
  for (const id of ["password", "ports", "health"])
    assert.equal(sprintFileReference(id, code).primary.source, full);
  assert.match(full, /^services:\n  db:\n    image: postgres:17/);
  for (const key of ["environment", "ports", "healthcheck", "volumes"])
    assert.match(full, new RegExp("^    " + key + ":", "m"));
  assert.match(full, /^volumes:\n  idle-engine-data:$/m);
  const keys = [...full.matchAll(/^([a-z]+):/gm)].map((x) => x[1]);
  assert.deepEqual(keys, ["services", "volumes"]);
});

test("complete claim and cursor files keep earlier code and keep server wiring separate", () => {
  const atom = sprintFileReference("riAtomic", code).primary.source;
  assert.match(
    atom,
    /func Grant[\s\S]*pool.Begin\(ctx\)[\s\S]*defer tx.Rollback\(ctx\)[\s\S]*INSERT INTO claims[\s\S]*return tx.Commit\(ctx\)/,
  );
  assert.doesNotMatch(atom, /claim work goes here/);
  const early = sprintFileReference("riCreditThrough", code);
  assert.doesNotMatch(early.primary.source, /pgxpool/);
  const end = sprintFileReference("riTimestampRequest", code);
  assert.match(
    end.primary.source,
    /func creditThroughTx[\s\S]*func ClaimElapsed/,
  );
  assert.equal(end.related[0].file, "cmd/server/main.go");
  assert.match(end.related[0].source, /^package main[\s\S]*store.ClaimElapsed/);
  assert.doesNotMatch(end.related[0].source, /reward.Credits|internal\/reward/);
});

test("probe and worker creation are explicit prerequisites, not hidden in the other file", () => {
  for (const [lesson, name] of [
    ["riPlayerLoad", "dbprobe"],
    ["riJobLoop", "worker"],
  ]) {
    const { placement, related } = sprintFileReference(lesson, code);
    const directory = "cmd/" + name;
    const entry = directory + "/main.go";
    assert.equal(placement.beforeVerify?.[0]?.code, "mkdir -p " + directory);
    assert.equal(placement.beforeVerify?.[1]?.code, entry);
    assert(
      related.some(
        ({ file, source }) =>
          file === entry && source.startsWith("package main"),
      ),
    );
    assert.equal(placement.verify, "go run ./" + directory);
  }
});
