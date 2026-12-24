export const rewardBuildFixture =
  "Assume the same package already provides Credits, which takes elapsed minutes as int64 and returns int64 (zero for nonpositive minutes, otherwise three gold per minute capped at 60 minutes). Write only the test.";

// The test targets an existing fixture, not a function from another snippet.
export const rewardFixture =
  "Assume the same package already provides credits, which takes elapsed minutes as int64 and returns int64 (zero for nonpositive minutes, otherwise two per minute capped at 30 minutes). Write only the test for this fixture; do not define credits or call a function from another part.";

const legacyTask =
  /With credits from the worked example, test case ([A-Za-z][A-Za-z0-9_]*) at (-?\d+) minutes expecting (-?\d+)\./g;

export function clarifyRewardTestPrompt(chunk: string, prompt: string) {
  if (chunk !== "riTest") return prompt;
  return prompt.replace(
    legacyTask,
    (_, name, minutes, expected) =>
      rewardFixture +
      ` Test case ${name} at ${minutes} minutes expecting ${expected}.`,
  );
}
