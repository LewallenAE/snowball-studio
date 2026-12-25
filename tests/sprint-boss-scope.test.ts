import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { sprintTestSetup } from "../src/content/sprint-test-setup";
import test from "node:test";
import { milestones, tracks } from "../src/content/tracks";

test("every graded Idle Engine Boss check links to lessons in its own unit", () => {
  assert.equal(milestones.length, 7);
  for (const { boss, chunks, title } of milestones) {
    assert.equal(boss.criterionLessons?.length, boss.criteria.length, title);
    const ids = new Set(chunks.map(({ id }) => id));
    for (const links of boss.criterionLessons!) {
      assert.ok(links.length > 0, title);
      for (const id of links) assert.ok(ids.has(id), `${title}: ${id}`);
    }
  }
  for (const track of tracks) {
    assert.ok(track.units.every(({ boss }) => !boss.criterionLessons));
  }
});

test("the sprint does not make optional PR work or a second replay scenario mandatory", () => {
  const [, , postgres, replay, http, , worker] = milestones;
  assert.doesNotMatch(
    postgres.boss.criteria.join(" "),
    /5432|5433|three.second/i,
  );
  assert.doesNotMatch(replay.boss.criteria.join(" "), /24 gold/);
  for (const unit of [http, worker]) {
    assert.doesNotMatch(
      unit.boss.criteria.join(" "),
      /(?:add|update|record[^.]*in) (?:a |the )?README/i,
    );
  }
  assert.equal(replay.boss.teamReview?.evidence.includes("24"), false);
});

test("the test setup preserves custom loopback credentials and port, and applies only that unit’s migrations", () => {
  const local =
    "postgresql://local_user:fake%40secret@127.0.0.1:5433/postgres?sslmode=disable";
  for (const id of ["riReplayTest", "riRace", "riJobRecovery"] as const) {
    const setup = sprintTestSetup(id);
    const probe = spawnSync(
      "bash",
      [
        "-ec",
        [
          setup.exportUrl,
          'psql() { printf "%s\\n" "$2|$5|$6|$7"; }',
          setup.prepare,
        ].join("\n"),
      ],
      { env: { ...process.env, DATABASE_URL: local }, encoding: "utf8" },
    );
    assert.equal(probe.status, 0, probe.stderr);
    const [create, ...applied] = probe.stdout.trim().split("\n");
    assert.equal(create, `${local}|-c|CREATE DATABASE ${setup.database}|`);
    assert.deepEqual(
      applied,
      setup.files.map(
        (file) =>
          `${local.replace("/postgres?", "/" + setup.database + "?")}|--single-transaction|-f|${file}`,
      ),
    );
    assert.ok(setup.run.includes(`^${setup.test}$`));
    const rejected = spawnSync(
      "bash",
      ["-ec", setup.exportUrl + `\ntest -z "\$${setup.key}"`],
      {
        env: {
          ...process.env,
          DATABASE_URL: local.replace("127.0.0.1", "unsafe.example"),
          [setup.key]: local,
        },
        encoding: "utf8",
      },
    );
    assert.equal(rejected.status, 0, rejected.stderr);
    assert.match(rejected.stderr, /loopback DATABASE_URL/);
  }
});
