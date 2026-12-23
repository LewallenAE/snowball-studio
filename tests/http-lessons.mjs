import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import backend from "../src/content/tracks/backend.ts";
import raven from "../src/content/tracks/raven.ts";

const dir = mkdtempSync(join(tmpdir(), "snowball-http-"));
try {
  const chunks = [backend.default ?? backend, raven.default ?? raven].flatMap(
    (track) => track.flatMap((unit) => unit.chunks),
  );
  const code = (id) => {
    const chunk = chunks.find((c) => c.id === id);
    assert(chunk, id);
    return chunk.syntax;
  };
  const route = code("riRoute").split("\n// In main,")[0];
  const reward = code("riReward");
  writeFileSync(
    join(dir, "go.mod"),
    "module snowball-http-fixture\n\ngo 1.22\n",
  );
  writeFileSync(
    join(dir, "http.go"),
    'package main\nimport ("context"; "log"; "net/http"; "strconv"; "time")\n' +
      [reward, route, code("riHandle"), code("httpRequestLog")].join("\n\n"),
  );
  writeFileSync(join(dir, "claim_http_test.go"), code("riHTTPTest"));
  writeFileSync(
    join(dir, "logging_test.go"),
    `package main
import ("bytes"; "log"; "net/http"; "net/http/httptest"; "strings"; "testing")

func TestRequestLogging(t *testing.T) {
    var output bytes.Buffer
    mux := http.NewServeMux()
    calls := 0
    mux.HandleFunc("POST /v1/players/{id}/claims", func(w http.ResponseWriter, r *http.Request) {
        calls++
        if r.PathValue("id") != "1" {
            t.Fatal("route did not fill id")
        }
        w.WriteHeader(http.StatusNoContent)
    })
    srv := &http.Server{Handler: withRequestLog(log.New(&output, "", 0), mux)}
    rec := httptest.NewRecorder()
    req := httptest.NewRequest("POST", "/v1/players/1/claims?token=not-for-logs", nil)
    srv.Handler.ServeHTTP(rec, req)
    if rec.Code != http.StatusNoContent || calls != 1 {
        t.Fatalf("status=%d calls=%d", rec.Code, calls)
    }
    got := output.String()
    if !strings.Contains(got, "method=POST duration=") || strings.Contains(got, "not-for-logs") {
        t.Fatalf("unexpected log: %q", got)
    }
}
`,
  );
  const run = spawnSync(
    process.env.GO_BIN || "go",
    ["test", "-count=1", "-v", "./..."],
    {
      cwd: dir,
      encoding: "utf8",
      timeout: 120_000,
    },
  );
  process.stdout.write(run.stdout ?? "");
  process.stderr.write(run.stderr ?? "");
  if (run.error) throw run.error;
  assert.equal(run.status, 0, "native Go HTTP fixture failed");
  for (const name of ["TestClaimHTTP", "TestRequestLogging"]) {
    assert.match(run.stdout, new RegExp("--- PASS: " + name + " "));
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
