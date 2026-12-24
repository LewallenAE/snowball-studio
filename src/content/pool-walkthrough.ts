const instructions = [
  "Declare openPool with a context and database URL, returning a pool pointer and an error.",
  "Give startup and the connection probe one shared three-second timeout.",
  "Defer cancel so the timeout’s resources are released on every return.",
  "Create the pool from the URL; creating it alone does not prove Postgres is reachable.",
  "Return early if creating the pool failed.",
  "Ping Postgres; if the probe fails, close the pool and return the error.",
  "Return the healthy pool and a nil error, then close the function body.",
] as const;

export function poolWalkthrough(syntax: string) {
  const lines = syntax.split("\n");
  return instructions.map((instruction, index) => ({
    instruction,
    code:
      index === instructions.length - 1
        ? lines.slice(index).join("\n")
        : lines[index],
  }));
}
