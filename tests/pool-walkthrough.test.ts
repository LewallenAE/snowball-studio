import assert from "node:assert/strict";
import test from "node:test";
import {
  checkPoolStep,
  poolWalkthrough,
} from "../src/content/pool-walkthrough";
import { chunks } from "../src/content/tracks";

test("the seven openPool steps add exactly one new piece and rebuild the reference", () => {
  const lesson = chunks.find(({ id }) => id === "riPool")!;
  const steps = poolWalkthrough(lesson.syntax);
  assert.equal(steps.length, 7);
  assert.deepEqual(
    steps.map(({ code }) => code.trim()),
    [
      "func OpenPool(ctx context.Context, url string) (*pgxpool.Pool, error) {",
      "pool, err := pgxpool.New(ctx, url)",
      "if err != nil { return nil, err }",
      "probe, cancel := context.WithTimeout(ctx, 3*time.Second)",
      "defer cancel()",
      "if err := pool.Ping(probe); err != nil { pool.Close(); return nil, err }",
      "return pool, nil\n}",
    ],
  );
  assert.equal(steps.map(({ code }) => code).join("\n"), lesson.syntax);
});

test("typing steps require the full prefix and tolerate normal Go indent styles", () => {
  const lesson = chunks.find(({ id }) => id === "riPool")!;
  const steps = poolWalkthrough(lesson.syntax);
  for (let i = 0; i < steps.length; i++) {
    const { code, expected } = steps[i];
    assert.equal(
      expected,
      steps
        .slice(0, i + 1)
        .map((s) => s.code)
        .join("\n"),
    );
    assert.equal(
      checkPoolStep(expected.replace(/^    /gm, "\t"), expected),
      null,
    );
    if (i > 0) assert.notEqual(checkPoolStep(code, expected), null);
    if (i < 6) assert.notEqual(checkPoolStep(lesson.syntax, expected), null);
  }
  assert.equal(steps[6].expected, lesson.syntax);
  assert.match(
    checkPoolStep(
      steps[1].expected.replace("pgxpool.New(ctx", "pgxpool.New(probe"),
      steps[1].expected,
    )!,
    /Check line 2/,
  );
});
