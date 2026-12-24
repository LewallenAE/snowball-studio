import assert from "node:assert/strict";
import test from "node:test";
import { poolWalkthrough } from "../src/content/pool-walkthrough";
import { chunks } from "../src/content/tracks";

test("the seven openPool steps add exactly one new piece and rebuild the reference", () => {
  const lesson = chunks.find(({ id }) => id === "riPool")!;
  const steps = poolWalkthrough(lesson.syntax);
  assert.equal(steps.length, 7);
  assert.deepEqual(
    steps.map(({ code }) => code.trim()),
    [
      "func openPool(ctx context.Context, url string) (*pgxpool.Pool, error) {",
      "probe, cancel := context.WithTimeout(ctx, 3*time.Second)",
      "defer cancel()",
      "pool, err := pgxpool.New(probe, url)",
      "if err != nil { return nil, err }",
      "if err := pool.Ping(probe); err != nil { pool.Close(); return nil, err }",
      "return pool, nil\n}",
    ],
  );
  assert.equal(steps.map(({ code }) => code).join("\n"), lesson.syntax);
});
