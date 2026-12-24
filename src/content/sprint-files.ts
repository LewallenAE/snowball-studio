import type { BossFileGuide } from "./types";

// Match the stable last lesson ID used by the sprint's boss screens.
export const sprintFiles: Partial<Record<string, BossFileGuide>> = {
  riMain: {
    entries: [
      {
        path: "go.mod",
        action: "Add",
        purpose: "Run go mod init from the project root to create the module.",
      },
      {
        path: "main.go",
        action: "Add",
        purpose:
          "Keep package main and the repo’s one func main() here. Print the startup line.",
      },
    ],
    note: "Run go run . from the folder with go.mod. If you made practice directories, you do not need to turn them into Go packages for this ticket.",
  },
  riTest: {
    entries: [
      {
        path: "reward.go",
        action: "Add",
        purpose:
          "Put the pure reward calculation here as a top-level function under package main.",
      },
      {
        path: "reward_test.go",
        action: "Add",
        purpose:
          "Use package main and import testing. Put the four boundary tests here; call the reward function directly.",
      },
      {
        path: "main.go",
        action: "Keep",
        purpose:
          "Keep your existing entry point. It can call the reward function directly for an optional smoke check, but the boss does not require it.",
      },
    ],
    note: "These files live side by side. Go compiles ordinary files in the same package together, so you do not import reward.go. Use go run . to run the package and go test ./... to run the tests. Running go run main.go by itself would omit reward.go.",
  },
  riPlayerLoad: {
    entries: [
      {
        path: "compose.yaml",
        action: "Add",
        purpose:
          "Put the local Postgres service, loopback port and health check here. Keep your real password out of the repo.",
      },
      {
        path: "db/001_players.sql",
        action: "Add",
        purpose:
          "Create the db/ folder and save the players table SQL here. Apply it to your local database before running the app.",
      },
      {
        path: "store.go",
        action: "Add",
        purpose:
          "Keep the pool setup and parameterized player insert and read in this file.",
      },
      {
        path: "main.go",
        action: "Edit",
        purpose:
          "Read the DB URL, call the store functions and print the stored balance. The Go driver installation updates go.mod and go.sum.",
      },
    ],
  },
  riReplayTest: {
    entries: [
      {
        path: "db/002_claims.sql",
        action: "Add",
        purpose:
          "Save the claims ledger DDL and apply it after the players table.",
      },
      {
        path: "claim.go",
        action: "Add",
        purpose:
          "Put the grant function and its transaction here. Reuse the earlier reward and pool code.",
      },
      {
        path: "claim_test.go",
        action: "Add",
        purpose:
          "Use a fresh local Postgres fixture for the replay test and read the stored balance.",
      },
    ],
  },
  riHTTPTest: {
    entries: [
      {
        path: "claim_http.go",
        action: "Add",
        purpose:
          "Put the HTTP handler and mux here, separate from the database transaction.",
      },
      {
        path: "main.go",
        action: "Edit",
        purpose: "Wire together the store, handler, router and HTTP server.",
      },
      {
        path: "claim_http_test.go",
        action: "Add",
        purpose:
          "Exercise the same router with httptest; keep the real Postgres replay test separate.",
      },
      {
        path: "README.md",
        action: "Add or edit",
        purpose:
          "Record the DB startup, server startup, tests and replay commands you ran.",
      },
    ],
  },
  riRace: {
    entries: [
      {
        path: "db/003_reward_cursor.sql",
        action: "Add",
        purpose:
          "Save the rewarded_through migration here. Apply it after the earlier schema files.",
      },
      {
        path: "claim.go",
        action: "Edit",
        purpose:
          "Add creditThroughTx and claimElapsed next to the existing claim logic.",
      },
      {
        path: "main.go",
        action: "Edit",
        purpose:
          "Wire the existing HTTP handler to claimElapsed using a server-owned cutoff.",
      },
      {
        path: "claim_concurrency_test.go",
        action: "Add",
        purpose:
          "Test two distinct keys against the same cutoff, then prove the next valid interval can still be claimed.",
      },
    ],
  },
  riJobRecovery: {
    entries: [
      {
        path: "db/004_reward_jobs.sql",
        action: "Add",
        purpose:
          "Save the queue table SQL; apply it after the player and cursor schema.",
      },
      {
        path: "worker.go",
        action: "Add",
        purpose:
          "Put enqueueReward, workOne and runWorker here. Reuse the existing creditThroughTx.",
      },
      {
        path: "worker_test.go",
        action: "Add",
        purpose:
          "Keep the worker child and crash/restart test in the same package so the test can call workOne.",
      },
      {
        path: "README.md",
        action: "Edit",
        purpose:
          "Record the exact command for the non-skipped recovery test using a disposable database.",
      },
    ],
    note: "Do not add a second func main(). If you wire up the local worker, call runWorker from your existing entry point with a cancelable context. The recovery test already launches a separate process using the Go test binary.",
  },
};
