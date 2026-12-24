import {
  type FileBlock,
  claimFunction,
  claimHeader,
  enqueueHeader,
  fixedGrant,
  handlerHeader,
  laterClaimHeader,
  lessonPlacement,
  loopHeader,
  playerFunction,
  playerHeader,
  poolHeader,
  raceFixturePrefix,
  raceTestHeader,
  replayFixturePrefix,
  replayTestHeader,
  routeHeader,
  serverMain,
  timedGrant,
  workHeader,
  workerTestHeader,
} from "./engineering-workflow";

const addHeader = (header: string, source: string) => header + "\n\n" + source;

const indent = (body: string) =>
  body
    .split("\n")
    .map((line) => (line ? "    " + line : ""))
    .join("\n");

const closeBody = (opening: string, body: string) =>
  opening + "\n" + indent(body) + "\n}";

const claimSkeletonMarker = "// claim work goes here\nreturn tx.Commit(ctx)";
const composeIds = ["compose", "password", "ports", "health"];
const headers: Readonly<Partial<Record<string, string>>> = {
  riReward: "package reward",
  riTest: "package reward",
  riPool: poolHeader,
  riRoute: routeHeader,
  riHandle: handlerHeader,
  riJobEnqueue: enqueueHeader,
  riJobStep: workHeader,
  riJobLoop: loopHeader,
  riJobRecovery: workerTestHeader,
};

/** Read the same lesson sources used by the recall drills. This changes only the reference. */
export function sprintFileReference(
  id: string,
  sourceFor: (id: string) => string,
) {
  const placement = lessonPlacement(0, id);
  if (!placement) throw new Error("Missing sprint placement for " + id);
  let source = sourceFor(id);
  const setup = placement.setup ?? [];
  let related: readonly FileBlock[] = setup.filter(
    ({ file }) => file !== placement.file,
  );
  const header = headers[id];

  if (header) {
    source = addHeader(header, source);
  } else if (composeIds.includes(id)) {
    const volumes = lessonPlacement(0, "health")?.setup?.[0]?.source;
    if (!volumes) throw new Error("Compose volume configuration is missing");
    source = [
      sourceFor("compose"),
      ...composeIds.slice(1).map((id) => indent(sourceFor(id))),
      volumes,
    ].join("\n");
  } else if (id === "riPlayerLoad") {
    source = addHeader(playerHeader, closeBody(playerFunction + " {", source));
  } else if (id === "riTx" || id === "riAtomic") {
    if (id === "riAtomic") {
      const skeleton = sourceFor("riTx");
      if (!skeleton.includes(claimSkeletonMarker))
        throw new Error("Missing claim transaction boundary");
      source = skeleton.replace(claimSkeletonMarker, source);
    }
    source = addHeader(claimHeader, closeBody(claimFunction + " {", source));
  } else if (id === "riReplayTest" || id === "riRace") {
    const prefix =
      id === "riReplayTest" ? replayFixturePrefix : raceFixturePrefix;
    source = addHeader(
      id === "riReplayTest" ? replayTestHeader : raceTestHeader,
      closeBody(prefix, source),
    );
  } else if (id === "riCreditThrough") {
    // At this checkpoint the transaction is injected; only the next
    // function uses pgxpool. An unused import would make this file fail.
    source = addHeader(
      laterClaimHeader.replace(
        /^\s*"github\.com\/jackc\/pgx\/v5\/pgxpool"\n/m,
        "",
      ),
      source,
    );
  } else if (id === "riTimestampRequest") {
    source = addHeader(
      laterClaimHeader,
      sourceFor("riCreditThrough") + "\n\n" + source,
    );
    related = [
      {
        file: "cmd/server/main.go",
        source: serverMain
          .replace(fixedGrant, timedGrant)
          .replace('    "idle-engine/internal/reward"\n', ""),
        note: "After applying the cursor migration, use this version of the server wiring. The HTTP handler does not change.",
      },
    ];
  } else if (id === "riSmoke") {
    // Both entries target the same terminal, not two different files.
    source = [
      ...setup
        .filter(({ file }) => file === placement.file)
        .map((b) => b.source),
      source,
      placement.verify,
    ].join("\n");
  }
  return { primary: { file: placement.file, source }, related, placement };
}
