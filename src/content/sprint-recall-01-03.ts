export const recall0103 = {
  dirs: {
    kind: "literal",
    instructions: [
      "Create internal/store and any missing parent directories. The same command succeeds when those directories already exist.",
    ],
  },
  tree: {
    kind: "literal",
    instructions: [
      "Use Bash brace expansion to pass three sibling paths under internal to mkdir. The shell expands the paths before mkdir runs.",
    ],
  },
  mod: {
    kind: "literal",
    instructions: [
      "Initialize the idle-engine module from the repository root so Go writes go.mod there and knows the module's import prefix.",
    ],
  },
  riMain: {
    kind: "go",
    instructions: [
      "Name this package main so it builds into a command rather than an importable library.",
      "Import fmt in this file to make its exported formatting functions available.",
      "Open the parameterless, resultless main function that runs when the command starts.",
      "Print the engine-ready message to standard output and append a newline.",
      "Close main's body so Go knows where the entry point ends.",
    ],
  },
  riReward: {
    kind: "go",
    instructions: [
      "Open a function that takes elapsed minutes as int64 and returns an int64 award.",
      "Exit with zero for nonpositive elapsed minutes so the claim can never deduct currency.",
      "Clamp the input to 60 if the elapsed time is above that ceiling.",
      "Convert the bounded minutes to credits at three gold per minute.",
      "Close the reward function's body.",
    ],
  },
  riTest: {
    kind: "go",
    instructions: [
      "Import testing to use the test handle that Go supplies.",
      "Open a named test with the Test prefix and a single *testing.T parameter.",
      "Evaluate the reward for 60 minutes in the if initializer and enter the failure branch only if it differs from 180.",
      "Mark the test failed and stop it, reporting the observed and expected integers.",
      "Close the mismatch-only branch.",
      "Close the test function.",
    ],
  },
  driver: {
    kind: "literal",
    instructions: [
      "Resolve and add the pgxpool dependency inside the v5 module family to the current Go module.",
    ],
  },
  compose: {
    kind: "yaml",
    instructions: [
      "Open Compose's top-level mapping of service definitions.",
      "Name the nested service db; other containers on the same default network can resolve it by that name.",
      "Select the official Postgres image's major-17 tag. The tag can move to newer patches within that major.",
    ],
  },
  password: {
    kind: "yaml",
    instructions: [
      "Open the service's environment mapping so entries become container environment variables.",
      "Have Compose reject an unset or empty DB_PASSWORD before passing its value to the entrypoint as POSTGRES_PASSWORD.",
    ],
  },
  ports: {
    kind: "yaml",
    instructions: [
      "Open the service's host-to-container port publication list.",
      "Map port 5432 on the host's IPv4 loopback to TCP port 5432 in the container without binding all host interfaces.",
    ],
  },
  health: {
    kind: "yaml",
    instructions: [
      "Open the service's health check block to define how Docker tests readiness.",
      "Run pg_isready directly in the container against its TCP loopback, not its Unix socket. The user argument does not make this a credential check.",
      "Set the pacing between probe runs to five seconds.",
      "Allow each probe up to three seconds before counting a timeout as a failed check.",
      "Mark the container unhealthy after eight consecutive failed checks.",
    ],
  },
  startDB: {
    kind: "literal",
    instructions: [
      "Start the db service detached and have Compose wait for its configured health check before returning.",
    ],
  },
  riPlayerSchema: {
    kind: "literal",
    instructions: [
      "Create the players table with a unique, non-null bigint ID and a required bigint balance. The CHECK rejects negative gold, while NOT NULL separately rejects missing balances.",
    ],
  },
  riPlayerLoad: {
    kind: "go",
    instructions: [
      "Insert id and initial gold into players using positional SQL parameters, and capture the command tag and error.",
      "Stop immediately if the insert failed instead of proceeding to a read that could mask the original error.",
      "Explicitly discard the unused command tag so the local declaration compiles.",
      "Declare an int64 destination that can hold a Postgres bigint balance.",
      "Look up the row by its bound ID, scan gold through the destination pointer, and return the scan error if there was one.",
    ],
  },
} as const;
