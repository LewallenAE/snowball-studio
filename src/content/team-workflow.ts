import type { TeamReviewRep } from "./types";

// Keyed by the last lesson's stable ID, not the unit title or sidebar order.
export const sprintTeamWorkflow: Partial<Record<string, TeamReviewRep>> = {
  riMain: {
    branch: "boss/01-boot-engine",
    title: "Boot the idle engine from the module root",
    evidence:
      "Show the exact go run ./cmd/server command and its one-line output.",
    review:
      "I cloned this and found cmd/server/main.go, but I don’t know where to run it or what a successful boot looks like. Can you document both?",
    response:
      "Run it from the module root. Add the command and the actual output to README.md; push that change to the same branch.",
    workedExample: true,
  },
  riTest: {
    branch: "boss/02-reward-boundaries",
    title: "Calculate capped offline rewards",
    evidence:
      "Run go test ./... -v; show named tests for negative, zero, typical, and over-cap input.",
    review:
      "The over-cap case passes. Can you show the exact 60-minute boundary is still eligible for all 180 gold?",
    response:
      "Add a named test using the same assertion pattern for 60 → 180, rerun the suite, and cite the test name and result.",
  },
  riPlayerLoad: {
    branch: "boss/03-postgres-player",
    title: "Persist and read a player in Postgres",
    evidence:
      "Show healthy database status and the balance printed by the probe. Redact every credential and database URL; do not paste .env or environment dumps.",
    review:
      "This works with your local setup. What do I need to supply and run on a clean checkout, without copying your password?",
    response:
      "Commit .env.example with only sample values and .gitignore, never .env. Document how to load DB_PASSWORD and DATABASE_URL, apply the migration, and run the probe. Include no values from your actual .env.",
  },
  riReplayTest: {
    branch: "boss/04-claim-replay",
    title: "Credit a replayed claim only once",
    evidence:
      "Show the real Postgres replay result: the same key is used twice and the final stored balance is 12.",
    review:
      "‘Exactly once’ sounds like different keys can’t claim the same elapsed interval. Does this test establish that, or only what happens when the request key is reused?",
    response:
      "Clarify the PR and its test description: this proves same-key retry safety. Point to the stored-gold assertion and note that different keys competing for one interval are tested in Unit 06. Don’t pull that implementation into this PR.",
  },
  riHTTPTest: {
    branch: "boss/05-claim-http",
    title: "Serve and test the claim endpoint",
    evidence:
      "Show the router test result and the separate real-Postgres replay evidence; label which uses a fake grant.",
    review:
      "Could an invalid request still call grant before returning 400? Show me what your test actually checks.",
    response:
      "Point to the assertion that rejected requests make zero grant calls. Ensure that check runs before the valid requests, then rerun TestClaimHTTP. If the test already checks it, update your PR evidence rather than changing good code.",
  },
  riRace: {
    branch: "boss/06-claim-concurrency",
    title: "Prevent double credit across competing claim keys",
    evidence:
      "Show both concurrent requests use distinct keys for one fixed cutoff and report the stored balance and cursor.",
    review:
      "After the race, how do I know you didn’t accidentally block the next legitimate claim as well?",
    response:
      "Show the later-cutoff cases from this unit: reusing an old key leaves both values unchanged; a fresh key earns only the next 15 gold. Cite the relevant assertions and rerun the DB test.",
  },
  riJobRecovery: {
    branch: "boss/07-worker-recovery",
    title: "Recover a crashed reward worker",
    evidence:
      "Show a non-skipped subprocess test against a fresh test DB: exit 99, no committed credit, restart, then 12 gold and one completed job.",
    review:
      "A green test could mean the DB case skipped. Where’s the proof the child actually crashed and a new process finished the pending job?",
    response:
      "Run the named recovery test with -v against the disposable DB. Cite the exit-code assertion and the final DB assertions, and paste the PASS line for the named test, not just the package result.",
  },
};
