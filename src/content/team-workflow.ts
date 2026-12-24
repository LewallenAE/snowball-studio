import type { TeamReviewRep } from "./types";

// Keyed by the last lesson's stable ID, not the unit title or sidebar order.
export const sprintTeamWorkflow: Partial<Record<string, TeamReviewRep>> = {
  riMain: {
    branch: "boss/01-boot-engine",
    stagePaths: ["main.go", "go.mod"],
    commitMessage: "Boot the idle engine",
    title: "Boot the idle engine from the module root",
    evidence: "Show the exact go run . command and its one-line output.",
    review:
      "I cloned this and found main.go, but I don’t know where to run it or what a successful boot looks like. Can you document both?",
    response:
      "Run it from the module root. Add the command and the actual output to README.md; push that change to the same branch.",
    workedExample: true,
  },
  riTest: {
    branch: "boss/02-reward-boundaries",
    stagePaths: ["reward.go", "reward_test.go"],
    commitMessage: "Add capped offline rewards and boundary tests",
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
    stagePaths: [
      "compose.yaml",
      "db/001_players.sql",
      "store.go",
      "main.go",
      "go.mod",
      "go.sum",
    ],
    commitMessage: "Persist players with Postgres",
    title: "Persist and read a player in Postgres",
    evidence:
      "Show the local DB startup command and the balance printed after a SQL read. Redact credentials and connection strings.",
    review:
      "This works with your local setup. What do I need to supply and run on a clean checkout, without copying your password?",
    response:
      "Document the environment variable names, schema setup, and the launch command you already ran. Include no values from your actual .env.",
  },
  riReplayTest: {
    branch: "boss/04-claim-replay",
    stagePaths: ["db/002_claims.sql", "claim.go", "claim_test.go"],
    commitMessage: "Prevent duplicate reward claims",
    title: "Credit a replayed claim only once",
    evidence:
      "Show the real Postgres result: same key retried, 12 gold stored, then 24 after a separate claim.",
    review:
      "‘Exactly once’ sounds like different keys can’t claim the same elapsed interval. Does this test establish that, or only what happens when the request key is reused?",
    response:
      "Clarify the PR and its test description: this proves same-key retry safety. Point to the stored-gold assertion and note that different keys competing for one interval are tested in Unit 06. Don’t pull that implementation into this PR.",
  },
  riHTTPTest: {
    branch: "boss/05-claim-http",
    stagePaths: ["claim_http.go", "main.go", "claim_http_test.go", "README.md"],
    commitMessage: "Serve and test the claim endpoint",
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
    stagePaths: [
      "db/003_reward_cursor.sql",
      "claim.go",
      "main.go",
      "claim_concurrency_test.go",
    ],
    commitMessage: "Prevent concurrent claims from double-paying",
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
    stagePaths: [
      "db/004_reward_jobs.sql",
      "worker.go",
      "worker_test.go",
      "README.md",
    ],
    commitMessage: "Recover a crashed reward worker",
    title: "Recover a crashed reward worker",
    evidence:
      "Show a non-skipped subprocess test against a fresh test DB: exit 99, no committed credit, restart, then 12 gold and one completed job.",
    review:
      "A green test could mean the DB case skipped. Where’s the proof the child actually crashed and a new process finished the pending job?",
    response:
      "Run the named recovery test with -v against the disposable DB. Cite the exit-code assertion and the final DB assertions, and paste the PASS line for the named test, not just the package result.",
  },
};
