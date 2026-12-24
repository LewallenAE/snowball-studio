# Snowball Studio

**Go Backend Sprint: Idle Engine** is the default seven-ticket Go build sprint: boot a repo, calculate rewards, persist a player, apply a claim once per request, expose one endpoint, make elapsed-time claims safe under concurrency, and recover a crashed Postgres worker. Each ticket builds on the same repo. Go Backend is a separate skill track; the five-lesson lease-worker capstone follows the introductory queue lessons without expanding the sprint. External side effects, feed pagination and benchmarking remain deeper topics. Python & DSA is the Python-only interview track, with separate manipulation and full-pattern practice. Neither track requires completing the other. The Python Interview Problem Ladder has five eight-rung families: Two Sum, stacks, sliding windows, heaps and graphs. Each goes from Tutorial to Motherfucking Wizard with prerequisites, a worked trace, line-by-line Python and runnable tests.

## Practice and data

1. In the Idle Engine build sprint, review the full worked example, then fold it away. Each step shows only new code and checks the whole prefix in a fresh editor. Read the failure mode and the construct table. Treat snippets as fragments in the stated context. Package imports, surrounding functions, fixtures and existing inputs may be supplied.
2. Try both isolated prompts. Cmd/Ctrl + Enter checks tokens and indentation locally. These checks do not compile or execute code.
3. Sign in from the header with an email code. Learners can save their own lesson progress and use the local syntax and Python checks. On the hosted instance, paid AI features are reserved for the configured owner. For that account, Generate Batch requests five tickets. The server filters out leaks and duplicates, retries small sets twice, and fills remaining slots with distinct exercises from the lesson material. Numbered buttons reopen any drill in the batch. Unsubmitted drafts and sprint typing checkpoints are kept when you navigate or reload the same tab. Drafts are separate for each exercise and account (including guests) and are not synced. Submitted practice and boss results are saved to your account. Next Queued Drill works from local state. The selected practice LLM grades every batch answer against the saved ticket. It receives a reference solution and concept names without lesson examples. The ticket takes precedence over the reference. New feedback identifies the scorer. A pass with blank feedback is preserved. An incomplete grade triggers one automatic retry with the same model, which may incur another provider charge. A ticket flagged as ungradable or a second incomplete grade records no attempt or miss. Explanations count as attempts. A miss schedules review in ten minutes. Success increases the interval from one day up to 32 days. Lock-in is a manual marker.
4. For the configured owner, paste code and test output for a unit boss. Other learners can use the visible boss checklist without AI grading. The review provider assesses the submitted evidence without executing code. Remove secrets and sensitive data first. The database stores the code, terminal output, per-criterion report and verdict. Reopen the boss to see the latest saved review.

## Vercel configuration

Use the Next.js project and server-only environment variables: DATABASE_URL (pooled Neon URL), NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET and STUDIO_OWNER_EMAIL. For a new database, apply db/001.sql and db/002.sql and use a dedicated non-superuser application role without BYPASSRLS. Existing deployments need no schema migration. The verified owner retains the existing studio-owner progress partition; other verified users have separate partitions keyed by Neon Auth user ID.

Public accounts use Neon Auth email-code sign-in. Enable email sign-in and new sign-ups on the target Neon Auth branch, and configure the trusted origin for the site. Follow Neon's [Auth production checklist](https://neon.com/docs/auth/production-checklist), including custom SMTP for reliable public email delivery. Use only test email addresses when exercising preview signup. Set STUDIO_PUBLIC_SIGNUP=false and redeploy to keep the app owner-only. This setting does not change the upstream Neon Auth configuration. For a private installation, disable public sign-ups in Neon as well. The hosted AI keys are never exposed to the browser and non-owners cannot call the paid endpoints. Self-hosters can set their own owner email and provider keys.

Set LLM_PROVIDER to anthropic, openai, gemini or compatible. Set the corresponding ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY or LLM_API_KEY. For compatible providers also set LLM_BASE_URL to the trusted HTTPS API root before /chat/completions.

LLM_FAST_MODEL selects generation, code grading and explanations. LLM_REVIEW_MODEL selects the boss reviewer independently. Use a bare model name for the primary provider or provider/model to route across providers. Configure keys for both providers when mixing. Choose model IDs available to the account. Optional comma-separated lists ANTHROPIC_MODELS, OPENAI_MODELS, GEMINI_MODELS and LLM_MODELS populate additional choices. LLM_MODEL remains a legacy fallback. Without a review tier the selected practice model handles reviews. Rates in src/lib/cost.ts are estimates. Unknown rates remain unpriced.

## Run and test

Use Node 22 or 24 and npm ci. Run npm run dev for development. Run npm run check and npm run build for verification. Start the production build with npm start -- -H 127.0.0.1 and run node tests/browser.mjs in another terminal with Playwright Chromium installed or CHROME_BIN set. Browser tests stub sessions and practice responses. Run node tests/draft-resume-browser.mjs to check same-tab draft recovery in all seven tracks and isolation between accounts. Unit tests use PGlite and provider fixtures. For a live smoke test check /api/health/db, sign in, generate a batch, submit, reload and review a boss with sanitized evidence.

## Authoring

Edit src/content/tracks. Each lesson supplies a stable ID, name, earlier prerequisites, example and prompt templates, three substitution sets, an interview line, hand-authored construct~role~consequence triples and a production failure. The first substitution set drives the worked example. The next two drive the isolated reps. The sprint is authored explicitly in raven.ts; it does not expand the backend prerequisite graph. Later unit bosses expect only the concepts in the worked build path. Go snippets are contextual examples and syntax drills are not execution tests. Tests check graph closure, card structure, selected SQL behavior, RLS, model routing, retries and pricing. Lexical scope checks are a filter. Review lesson sequencing and generated feedback for semantic correctness.

### Under the Hood / Interview Defense

Use the collapsed section after a worked example to rehearse why it works: answer the follow-ups out loud or submit a short written answer for optional AI grading, then reveal the mechanics, concrete failure mode, misconception, and model answer. Follow-up feedback uses the configured default model and the server-owned question and rubric. It does not affect practice scores or progress. The content is keyed by lesson ID in `src/content/defense/`, so shared lessons reuse the same defense. New lessons can omit it until they have been written; cards without entries and boss tickets render no panel.

Compose reference: [networking and service names](https://docs.docker.com/compose/how-tos/networking/), [startup order](https://docs.docker.com/compose/how-tos/startup-order/), [environment interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/), [port publishing](https://docs.docker.com/engine/network/port-publishing/), [the official Postgres image and PGDATA](https://hub.docker.com/_/postgres), [pg_isready](https://www.postgresql.org/docs/17/app-pg-isready.html), and [compose up --wait](https://docs.docker.com/reference/cli/docker/compose/up/).

Idle Engine reliability references: [Postgres row-level locks](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS) and [queue selection with SKIP LOCKED](https://www.postgresql.org/docs/17/sql-select.html#SQL-FOR-UPDATE-SHARE). The sprint worker keeps all work inside one short Postgres transaction. It is not a recipe for exactly-once external side effects. The Go Backend lease unit separates claim, idempotent payout, and fenced completion. To execute its exact authored examples with a real worker crash, create a **fresh disposable PostgreSQL database only**, install Go 1.24+ and run `LEASE_TEST_DB_URL=postgres://... node --import tsx tests/lease-worker.mjs` (optionally set `GO_BIN`). The runner creates fixture tables and requires a non-skipped race-enabled test; recreate that database for every run. Do not point it at your studio database.

### Idle Engine project workflow

The sprint builds one Go module. Keep runnable commands in `cmd/server`,
`cmd/dbprobe`, and `cmd/worker`; put the connection helper in `internal/db`,
pure calculations in `internal/reward`, SQL operations in `internal/store`,
and HTTP parsing and status mapping in `internal/http`. The file label above
each worked block tells you where to put it. Full implementation shows the complete file, including its package, imports,
and surrounding function. Separate caller files are labeled in the same panel.
The typing drill still uses only the lesson’s lines.
If you started with a root `main.go`, move it to `cmd/server/main.go` instead of
creating a second copy. Existing progress IDs are unchanged.

Unit 03 shows the contents of `.env.example` and `.gitignore` above the copy
command. Create `.env.example` in the Idle Engine repo root beside
`compose.yaml` and add the ignore rules. Then, in WSL2 or Bash:

```sh
test -e .env || cp .env.example .env
```

No existing password is required for a fresh Compose database. Leave the
sample as-is for disposable local development or choose a local password and
use it in both `DB_PASSWORD` and `DATABASE_URL`. Postgres initializes its
password from this setting only when the database volume is empty. If the
volume already exists, use its existing password in both settings.

```sh
set -a
. ./.env
set +a
docker compose up -d --wait db
```

Compose maps `DB_PASSWORD` to the container’s `POSTGRES_PASSWORD`. Exported
`DATABASE_URL` is consumed by local Go commands and `psql`. Load it again in a new
terminal. Use a separate disposable URL for each integration fixture. Commit only
the placeholder template and ignore rules, never `.env`; remove passwords and
connection strings from PR and Boss evidence.

Apply numbered SQL files against a disposable local Postgres with `psql` before
running the app. Use `DATABASE_URL` locally; keep credentials out of Git and
terminal evidence. In a production release, use migration tooling with a
migration history and a separate migration identity. App startup only opens
and probes the pool. It does not create tables or insert fixture data.

Run `node --import tsx tests/idle-project.mjs` with Go 1.24+ to assemble the
authored snippets and compile and race-test their actual packages. To exercise
the migrations, pool, and non-skipped transaction, concurrency, and subprocess
crash tests, set `IDLE_WORKFLOW_DATABASE_URL` to a **fresh disposable PostgreSQL
database only**. Never point this runner at any existing app or Studio database.
