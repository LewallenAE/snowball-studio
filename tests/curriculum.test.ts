import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { express, modules, tracks } from "../src/content/tracks";
import interview from "../src/content/tracks/python-interview";
import {
  interviewDefenseByLesson,
  withInterviewDefense,
} from "../src/content/defense";

test("Python interview worked examples and drills parse; key examples execute", (t) => {
  const cards = interview.flatMap((u) => u.chunks);
  const checks = `
class Node:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

grid = [[8, 7, 6], [5, 4, 3]]
exec(examples["pyNestedWrite"])
assert grid == [[8, 7, 6], [9, 4, 3]]
assert pair_indices([3, 3], 6) == [0, 1]
assert pair_indices([1, 2], 4) == []
assert group_words(["Tea", "eat", "tan"]) == [["Tea", "eat"], ["tan"]]
assert sorted_pair([1, 4, 6, 9], 13) == [1, 3]
nums = [0, 1, 0, 3, 12]
move_zeros(nums)
assert nums == [1, 3, 12, 0, 0]
assert best_sum([-5, -2, -4], 2) == -6
assert best_sum([], 1) is None
assert longest_unique("abba") == 2
assert longest_unique("") == 0
intervals = [[2, 3], [1, 2], [6, 6]]
assert merge_closed(intervals) == [[1, 3], [6, 6]]
assert intervals[0] == [2, 3]
assert balanced("([])") and not balanced("([)]")
assert find_first([1, 4, 4, 9], 4) == 1
assert find_first([1, 4, 4, 9], 10) == -1
assert first_feasible(0, 10, lambda x: x*x >= 50) == 8
assert rotated_search([4, 5, 6, 7, 0, 1, 2], 0) == 4
assert rotated_search([], 0) == -1
ListNode = Node
assert reverse_links(Node(1, Node(2))).val == 2
assert remove_from_end(Node(1, Node(2)), 2).val == 2
root = Node(1)
root.left, root.right = None, Node(2)
root.right.left, root.right.right = None, None
assert depth(root) == 2
assert islands([[1, 0], [0, 1]]) == 2
assert islands([]) == 0
assert build_dependencies(4, [(0, 2), (1, 2)])[1] == [0, 0, 2, 0]
assert choose_sum([2, 3, 6, 7], 7) == [[2, 2, 3], [7]]
assert best_nonadjacent([2, 7, 9, 3, 1]) == 12
assert can_reach_end([2, 3, 1, 1, 4])
assert not can_reach_end([3, 2, 1, 0, 4])
root = {}
insert(root, "apple")
assert trie_lookup(root, "app", True)
assert not trie_lookup(root, "app")
assert trie_lookup(root, "apple")
`;
  const r = spawnSync(
    "python3",
    [
      "-c",
      `
import json, sys
examples = {}
for card in json.load(sys.stdin):
    for i, code in enumerate(card["cases"]):
        compile(code, card["id"] + "-" + str(i), "exec")
    code = card["cases"][0]
    examples[card["id"]] = code
    if "def " in code:
        exec(code)
${checks}
`,
    ],
    {
      input: JSON.stringify(
        cards.map((c) => ({
          id: c.id,
          cases: [c.syntax, ...c.reps.map((r) => r.answer)],
        })),
      ),
      encoding: "utf8",
      timeout: 10000,
    },
  );
  if ((r.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") {
    t.skip("Python 3 is required for executing the curriculum samples");
    return;
  }
  assert.equal(r.status, 0, r.error?.message || r.stderr);
  const python = tracks.find((tr) => tr.title === "Python & DSA")!;
  const ids = new Set(python.units.flatMap((u) => u.chunks.map((c) => c.id)));
  assert.equal(ids.size, 63);
  assert(
    python.units.every((u) =>
      u.chunks.every((c) => c.requires.every((id) => ids.has(id))),
    ),
  );
});

test("Raven worked SQL credits a retried request only once", async () => {
  const db = new PGlite();
  const card = (id: string) => express.find((c) => c.id === id)!.syntax;
  try {
    await db.exec(card("riPlayerSchema") + card("riLedger"));
    const [, insert, read] =
      card("riPlayerLoad").match(/"(INSERT.*?)"(?=[\s\S]*"(SELECT.*?)")/) ?? [];
    assert(insert && read);
    await db.query(insert, [1, 0]);
    const [claim, credit] = [
      ...card("riAtomic").matchAll(/"((?:INSERT|UPDATE)[^"]+)"/g),
    ].map((m) => m[1]);
    const grant = async (key: string, amount: number, fail = false) => {
      await db.exec("BEGIN");
      const result = await db.query(claim, [1, key, amount]);
      if (result.affectedRows === 0) return db.exec("ROLLBACK");
      await db.query(credit, [amount, 1]);
      await db.exec(fail ? "ROLLBACK" : "COMMIT");
    };
    await grant("first", 12);
    await grant("first", 24);
    assert.deepEqual((await db.query(read, [1])).rows, [{ gold: 12 }]);
    await grant("second", 12, true);
    await grant("second", 12);
    assert.deepEqual((await db.query(read, [1])).rows, [{ gold: 24 }]);
    assert.deepEqual(
      (await db.query("SELECT COUNT(*)::integer AS count FROM claims")).rows,
      [{ count: 2 }],
    );
  } finally {
    await db.close();
  }
});

test("Interview defense covers the existing curriculum and preserves optional units", () => {
  const known = new Set(
    modules.flatMap((track) =>
      track.units.flatMap((unit) => unit.chunks.map(({ id }) => id)),
    ),
  );
  const expected = [31, 56, 38, 95, 55, 63, 27];
  assert(Object.keys(interviewDefenseByLesson).length >= 356);
  for (const [id, entries] of Object.entries(interviewDefenseByLesson)) {
    assert(known.has(id), "Orphan defense entry: " + id);
    assert(entries?.length, "Empty defense entry: " + id);
    assert.equal(
      new Set(entries.map((entry) => entry.construct)).size,
      entries.length,
      id,
    );
    for (const {
      construct,
      mechanics,
      failureMode,
      misconception,
      answer,
      followUps,
    } of entries) {
      assert(
        [
          construct,
          mechanics,
          failureMode,
          misconception,
          answer,
          ...followUps,
        ].every((value) => value?.trim()),
        id,
      );
      assert(followUps.length === 1 || followUps.length === 2, id);
      assert(
        followUps.every((question) => question?.endsWith("?")),
        id,
      );
    }
  }
  modules.forEach((module, i) => {
    const review = withInterviewDefense(module);
    assert.equal(review.units.length, module.units.length);
    const covered = review.units.flatMap((unit, j) => {
      assert.equal(unit.chunks, module.units[j].chunks);
      assert.equal(unit.boss, module.units[j].boss);
      return unit.chunks.filter(
        ({ id }) => unit.interviewDefense?.[id]?.length,
      );
    });
    assert(covered.length >= expected[i], module.title);
  });

  const [unit] = modules[0].units;
  const unfinished = {
    ...unit,
    chunks: [{ ...unit.chunks[0], id: "future-lesson-without-defense" }],
  };
  assert.equal(
    withInterviewDefense({ ...modules[0], units: [unfinished] }).units[0],
    unfinished,
  );
  assert.equal(interviewDefenseByLesson.compose?.length, 3);
});

test("Raven reliability examples keep cursor, gold and job completion atomic", async () => {
  const db = new PGlite();
  const card = (id: string) => express.find((c) => c.id === id)!.syntax;
  const sql = (id: string) =>
    [...card(id).matchAll(/"((?:SELECT|INSERT|UPDATE)[^"]+)"/g)].map(
      (m) => m[1],
    );
  const start = new Date("2026-01-01T00:00:00Z");
  const cutoff = new Date("2026-01-01T00:04:00Z");
  const [lock, advance] = sql("riCreditThrough");
  const [reserve, record] = sql("riTimestampRequest");
  const [enqueue] = sql("riJobEnqueue");
  const [take, finish] = sql("riJobStep");
  const credit = async (id: number, to: Date) => {
    const {
      rows: [{ rewarded_through }],
    } = await db.query<{ rewarded_through: Date }>(lock, [id]);
    const minutes = Math.floor(
      (to.getTime() - rewarded_through.getTime()) / 60_000,
    );
    if (minutes <= 0) return 0;
    const award = Math.min(minutes, 60) * 3;
    await db.query(advance, [award, to, id]);
    return award;
  };
  const state = async (id: number) =>
    (
      await db.query(
        "SELECT gold, rewarded_through FROM players WHERE id = $1",
        [id],
      )
    ).rows[0];
  try {
    for (const id of ["riPlayerSchema", "riLedger", "riCursor", "riJobSchema"])
      await db.exec(card(id));
    for (const id of [1, 2])
      await db.query(
        "INSERT INTO players (id, gold, rewarded_through) VALUES ($1, 0, $2)",
        [id, start],
      );

    // Executes the actual lesson SQL serially. The Go exercise covers competing connections.
    for (const [key, to, expected] of [
      ["a", cutoff, 12],
      ["b", cutoff, 0],
      ["a", new Date("2026-01-01T00:09:00Z"), null],
    ] as const) {
      await db.exec("BEGIN");
      const res = await db.query(reserve, [1, key]);
      if (expected === null) {
        assert.equal(res.affectedRows, 0);
        await db.exec("ROLLBACK");
      } else {
        assert.equal(res.affectedRows, 1);
        const award = await credit(1, to);
        assert.equal(award, expected);
        await db.query(record, [award, 1, key]);
        await db.exec("COMMIT");
      }
    }
    assert.deepEqual(await state(1), { gold: 12, rewarded_through: cutoff });

    const {
      rows: [queued],
    } = await db.query<{ id: number }>(enqueue, [2, cutoff]);
    for (const action of ["ROLLBACK", "COMMIT"]) {
      await db.exec("BEGIN");
      const {
        rows: [job],
      } = await db.query<{ id: number; player_id: number; through_at: Date }>(
        take,
      );
      assert.equal(job.id, queued.id);
      assert.equal(await credit(job.player_id, job.through_at), 12);
      await db.query(finish, [job.id]);
      await db.exec(action);
      const committed = action === "COMMIT";
      assert.deepEqual(await state(2), {
        gold: committed ? 12 : 0,
        rewarded_through: committed ? cutoff : start,
      });
      assert.deepEqual(
        (await db.query("SELECT done_at IS NOT NULL AS done FROM reward_jobs"))
          .rows,
        [{ done: committed }],
      );
    }
    assert.deepEqual((await db.query(take)).rows, []);
  } finally {
    await db.close();
  }
});
