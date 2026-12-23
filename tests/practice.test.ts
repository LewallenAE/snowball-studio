import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import type { PoolClient } from "pg";
import { readFileSync } from "node:fs";
import { chunks } from "../src/content/tracks";
import { history, submitGraded, save, getDrill } from "../src/lib/practice";
import { mutation, generate, gradeSnowball } from "../src/lib/instructor";
import { POST } from "../src/app/api/practice/route";
test("owner-only access fails closed", async () => {
  const req = new Request("https://example.org", {
    headers: { authorization: "Bearer " + "x".repeat(32) },
  });
  assert.equal((await POST(req)).status, 401);
});
test("model output cannot introduce executable syntax", () => {
  for (const c of chunks) {
    assert.equal(
      mutation(c, {
        scenario: "A workspace needs a new report.",
        values: c.pattern.cases[1],
      }).solution,
      c.reps[0].answer,
    );
    assert.throws(() =>
      mutation(c, {
        scenario: "A workspace needs a new report.",
        values: c.pattern.cases[1].map(() => ";DROP TABLE x"),
      }),
    );
  }
});
test("generate with stub provider, save, retry and retain evidence", async () => {
  const pg = new PGlite();
  const original = global.fetch;
  try {
    const db = pg as unknown as PoolClient;
    for (const f of ["001", "002", "002"])
      await pg.exec(readFileSync("db/" + f + ".sql", "utf8"));
    await pg.exec(
      "create role trainee; grant usage on schema studio to trainee;grant select,insert,update on all tables in schema studio to trainee;set role trainee;set studio.uid='studio-owner'",
    );
    process.env.LLM_PROVIDER = "openai";
    process.env.OPENAI_API_KEY = "dummy";
    global.fetch = async () =>
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                scenario: "A game tracks ore.",
                values: ["silver", "7"],
              }),
            },
          },
        ],
      });
    const drill = await generate(chunks[0]);
    await save(db, "studio-owner", "local", drill);
    const [item] = await history(db, "studio-owner", "local");
    assert(!("solution" in item));
    const saved = await getDrill(db, "studio-owner", "local", item.id);
    let scored = 0;
    global.fetch = async (_, init) => {
      scored++;
      const body = JSON.parse(String(init?.body));
      const { userAnswer, referenceSolution } = JSON.parse(
        body.messages.at(-1).content,
      );
      assert.equal(referenceSolution, "silver := 7");
      const passed = userAnswer === "silver := 7";
      const result = {
        passed,
        advice: passed ? "Correct" : "Declare the binding",
        mistake_type: passed ? null : "binding",
      };
      return Response.json({
        choices: [{ message: { content: JSON.stringify(result) } }],
      });
    };
    for (const answer of ["silver = 7", "silver := 7"]) {
      const grade = await gradeSnowball(
        [chunks[0]],
        saved.prompt,
        saved.solution,
        answer,
      );
      const recorded = await submitGraded(
        db,
        "studio-owner",
        "local",
        item.id,
        answer,
        grade,
      );
      assert.equal(recorded.passed, answer === "silver := 7");
    }
    assert.equal(scored, 2);
    assert.equal(
      (await history(db, "studio-owner", "local"))[0].feedback.graded_by,
      drill.model,
    );
    assert.equal((await history(db, "studio-owner", "local"))[0].passed, true);
    assert.equal(
      (await pg.query("select * from studio.recommendations")).rows.length,
      1,
    );
    await pg.exec("set studio.uid='someone-else'");
    assert.equal((await history(db, "studio-owner", "local")).length, 0);
  } finally {
    global.fetch = original;
    await pg.close();
  }
});
test("owner progress, remediation, review scheduling and assessment evidence survive reload under RLS", async () => {
  const {
    saveBatch,
    chunkState,
    weakPrereqs,
    lockIn,
    submitGraded,
    recordBoss,
    recordExplanation,
  } = await import("../src/lib/practice");
  const pg = new PGlite();
  const db = pg as unknown as PoolClient;
  try {
    for (const n of ["001", "002"])
      await pg.exec(readFileSync("db/" + n + ".sql", "utf8"));
    await pg.exec(
      "create role pupil; grant usage on schema studio to pupil; grant select,insert on all tables in schema studio to pupil;grant update on studio.progress,studio.deficiencies to pupil;set role pupil;set studio.uid='studio-owner'",
    );
    await saveBatch(db, "studio-owner", "local", [
      { prompt: "start", solution: "x := 1", model: "fake" },
      { prompt: "init", solution: "y := 2", model: "fake" },
    ]);
    const state = () => chunkState(db, "studio-owner", "local", "Values");
    const { drills } = await state();
    assert.equal(drills.length, 2);
    await submitGraded(db, "studio-owner", "local", drills[0].id, "x=1", {
      passed: false,
      advice: "Declare first",
      mistake_type: "binding",
    });
    const miss = await state();
    assert.equal(miss.progress.competency, 0);
    assert.equal(miss.progress.mistakes_count, 1);
    assert.equal(miss.deficiencies[0].advice, "Declare first");
    assert.deepEqual(
      await weakPrereqs(db, "studio-owner", ["local", "update"]),
      ["local"],
    );
    await lockIn(db, "studio-owner", "local");
    for (let i = 0; i < 7; i++)
      await submitGraded(db, "studio-owner", "local", drills[0].id, "x := 1", {
        passed: true,
        advice: "OK",
      });
    await recordExplanation(
      db,
      "studio-owner",
      "local",
      "I infer an integer.",
      {
        passed: true,
        advice: "Correct",
      },
    );
    const report = {
      qualified: true,
      summary: "good",
      criteria: [{ criterion: "works", passed: true, note: "ok" }],
    };
    await recordBoss(
      db,
      "studio-owner",
      "local",
      "Values",
      "code",
      "terminal",
      report,
    );
    const pass = await state();
    assert.equal(pass.progress.reps_completed, 9);
    assert.equal(pass.progress.mistakes_count, 1);
    assert.equal(pass.progress.competency, 6);
    assert(pass.progress.locked_in);
    assert(pass.progress.next_review_at > miss.progress.next_review_at);
    assert.equal(pass.deficiencies.length, 0);
    assert.deepEqual(pass.bossAssessment.report, report);
    assert.equal(
      (
        await pg.query(
          "select terminal_output from studio.attempts where mode='boss'",
        )
      ).rows.length,
      1,
    );
    assert.equal(
      (
        await pg.query<{ terminal_output: string }>(
          "select terminal_output from studio.attempts where mode='boss'",
        )
      ).rows[0].terminal_output,
      "terminal",
    );
    assert.equal(
      (await pg.query("select * from studio.attempts where mode='explain'"))
        .rows.length,
      1,
    );
    const { completeBatch } = await import("../src/lib/batch");
    const { plan } = await import("../src/content/tracks");
    const scope = plan(["tree"]).reverse();
    const batch = completeBatch([], scope);
    await save(db, "studio-owner", "tree", {
      prompt: "Earlier single",
      solution: "old",
      model: "demo",
    });
    await pg.exec("select pg_sleep(0.01)");
    await saveBatch(db, "studio-owner", "tree", batch);
    const saved = await history(db, "studio-owner", "tree");
    assert.equal(saved.length, 6);
    const first = saved[0];
    assert.equal(
      saved.filter((d) => d.batch_key === first.batch_key).length,
      5,
    );
    assert(!("solution" in first));
    assert(first.curated);
    await submitGraded(db, "studio-owner", "tree", first.id, "answer", {
      passed: true,
      advice: "Correct",
    });
    const after = await history(db, "studio-owner", "tree");
    assert.deepEqual(
      after.map((d) => d.id),
      saved.map((d) => d.id),
    );
    assert.equal(after[0].passed, true);
    assert.equal(
      after.filter((d) => d.batch_key === first.batch_key && d.passed === null)
        .length,
      4,
    );
    await pg.exec("set studio.uid='other'");
    assert.equal((await state()).bossAssessment, null);
    assert.equal((await state()).progress, null);
    assert.deepEqual(await weakPrereqs(db, "studio-owner", ["local"]), []);
    await assert.rejects(
      lockIn(db, "studio-owner", "update"),
      /row-level security/,
    );
  } finally {
    await pg.close();
  }
});
test("requests with a cookie from another origin fail before session access", async () => {
  const req = new Request("https://example.org/api/practice", {
    method: "POST",
    headers: { cookie: "a=b", origin: "https://other.example" },
  });
  assert.equal((await POST(req)).status, 403);
});
