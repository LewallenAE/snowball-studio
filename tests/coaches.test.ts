import test from "node:test";
import assert from "node:assert/strict";
import { speaker, prompt, lessons } from "../src/lib/coaches";
import { POST, GET } from "../src/app/api/coaches/route";
test("both coaches teach before each drill, alternating the lead", () => {
  assert.deepEqual(
    Array.from({ length: 6 }, (_, i) => speaker(i)),
    ["openai", "gemini", "learner", "gemini", "openai", "learner"],
  );
  assert.equal(lessons.length, 7);
  const p = prompt(0, 1, [{ who: "openai", text: "Worked shipping example" }]);
  assert.match(p, /Worked shipping example/);
  assert.match(p, /1042/);
  assert.ok(!p.includes(lessons[0].check));
});
test("no anonymous access to hosted models", async () => {
  const url = "https://example.com/api/coaches";
  assert.equal((await GET(new Request(url))).status, 401);
  assert.equal((await POST(new Request(url, { method: "POST" }))).status, 403);
  assert.equal(
    (
      await POST(
        new Request(url, {
          method: "POST",
          headers: {
            origin: "https://example.com",
            "content-type": "application/json",
            "content-length": "2",
          },
          body: "{}",
        }),
      )
    ).status,
    401,
  );
});
