import type { Chunk } from "./types";

export const playerSchemaId = "riPlayerSchema";
export const playerLoadId = "riPlayerLoad";
export const playerTableRevision = "linked-player-table-v1";

const identifier = "[a-z][a-z0-9_]{0,28}";
const legacyPair = new RegExp(
  "^Write two independent snippets in order, separated by a blank line\\.\\r?\\n" +
    "1\\. Define a player record · Create (" +
    identifier +
    ") with a bigint primary key and required nonnegative gold\\.\\r?\\n" +
    "2\\. Insert and read with bound parameters · Inside a function returning error, insert id and initial into (" +
    identifier +
    "), then read the stored gold into a local int64\\.$",
);

export function legacyPlayerTable(chunk: string, prompt: string) {
  if (chunk !== playerLoadId) return null;
  const match = legacyPair.exec(prompt.trim());
  return match && match[1] !== match[2] ? match[1] : null;
}

export function playerTableTicket(
  schema: Chunk,
  load: Chunk,
  table: string,
  legacy = false,
) {
  const fill = (value: string) => value.replaceAll("@0", table);
  const legacyTask =
    "Assume pool, ctx, id and initial are in scope. Inside a function returning error, insert id and initial into @0, then read the stored gold into a local int64.";
  const legacyGo = [
    'tag, err := pool.Exec(ctx, "INSERT INTO @0 (id, gold) VALUES ($1, $2)", id, initial)',
    "if err != nil { return err }",
    "_ = tag",
    "var gold int64",
    'return pool.QueryRow(ctx, "SELECT gold FROM @0 WHERE id = $1", id).Scan(&gold)',
  ].join("\n");
  return {
    prompt: [
      "Write a SQL snippet followed by a Go snippet, separated by a blank line. Both snippets must use the same table, " +
        table +
        ".",
      "1. " + schema.name + " · " + fill(schema.pattern.task),
      "2. " +
        load.name +
        " · Use the same table from step 1. " +
        fill(legacy ? legacyTask : load.pattern.task),
    ].join("\n"),
    solution: [schema.pattern.syntax, legacy ? legacyGo : load.pattern.syntax]
      .map(fill)
      .join("\n\n"),
  };
}
