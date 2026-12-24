// Old curriculum fallbacks used explicit independent parts but sometimes
// omitted the inputs for Part 2. Clarify those fixtures on read without
// changing the reference, historical attempt, or learner's submission.
const fixtureByLesson: Readonly<Partial<Record<string, string>>> = {
  insert:
    "Part 2 starts with its stated table and insert column already present. Do not run Part 1 as its setup.",
  foreign:
    "Part 2 starts with its named empty child table and its named parent with a unique id. The older drill uses id even if Part 1 uses a different key.",
  bound:
    "Part 2 starts with its named table and both named columns already present. The first parameter is supplied by the caller.",
  riLedger:
    "Part 2 starts with players(id bigint PRIMARY KEY), even when Part 1 creates a differently named table.",
  riAtomic:
    "Part 2 starts with players and its stated ledger, including the composite key on player_id and request_key.",
  riHandle:
    "Part 2 builds the handler independently; its caller supplies the apply function and a router with an id path parameter.",
  riCreditThrough:
    "Part 2 starts with players(id, gold, rewarded_through), even when Part 1 alters a different table. It uses the supplied credits function.",
  riTimestampRequest:
    "Part 2 uses the supplied creditThroughTx helper and the claims table, not any differently named helper from Part 1.",
  riRace:
    "Part 2 uses the supplied claimElapsed helper and the migrated players and claims tables.",
  riJobEnqueue:
    "Part 2 starts with the worked reward_jobs schema, even when Part 1 creates a differently named table.",
  riJobStep:
    "Part 2 starts with the worked reward_jobs schema and the supplied creditThroughTx helper.",
  riJobLoop:
    "Part 2 uses the separately supplied workOne function (context, pool, optional hook; returns bool and error), not the function named in Part 1.",
  riJobRecovery:
    "Part 2 starts in a fresh fixture database with all four migrations and uses the worked openPool, enqueueReward, and workOne helpers.",
};

export function clarifyLegacyFixture(chunk: string, prompt: string) {
  const notice = fixtureByLesson[chunk];
  if (
    !notice ||
    !/^Write two independent snippets in order, separated by a blank line\.\r?\n1\. .+\r?\n2\. /s.test(
      prompt,
    )
  ) {
    return prompt;
  }
  return prompt.replace(/(\r?\n2\. )/, "$1" + notice + " ");
}
