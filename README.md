# Snowball Studio

Snowball Studio is a practice lab for building software from a blank editor. Study a working example, close it, rebuild it from memory, then prove what works with a test or a short explanation.  This builds fluency and not just wrote memorization.

**[Open Snowball Studio](https://snowball-studio-two.vercel.app/)**

## Choose a starting point

| If you want to… | Start here |
| --- | --- |
| Build and evaluate an RL environment | **[RL Research Lab · Project 01](https://snowball-studio-two.vercel.app/rl-lab)** under Skill Tracks. Work through a five-invoice billing desk in Python. Run isolated browser checks and download your own project for an IDE or Colab. The notebook runs a real SmolLM2 baseline, trains a LoRA adapter on three records and compares two reserved records. Drafts stay in this browser. |
| Build a Go backend from scratch | **Go Backend Sprint: Idle Engine.** Seven tickets in one repo: create a runnable Go module, test reward calculations, persist player state, make claims safe to retry, expose an HTTP endpoint, handle concurrent claims, and recover a crashed PostgreSQL worker. |
| Go deeper on a specific skill | **Go Core & Concurrency**, **PostgreSQL**, **Go Backend**, **Go Platform**, or **Applied AI & Post-Training**. The Go Backend track takes the sprint's short-transaction worker further with a five-lesson lease-worker capstone. |
| Practice DSA in Python | **Skill Tracks → DSA.** Choose a lesson, review its concept, rebuild the syntax in Python drills, then open Practice problems. Each lesson has three new variations with local tests, hints and optional solutions. Related worked problems include traces. Use the Unit Boss for a custom challenge at your chosen difficulty. |

The Applied AI track starts with the [Caisson RL Environment & Eval Engineering curriculum](examples/caisson/QUALIFICATIONS.md). Its five stages begin with a verifiable task contract and end with evidence-backed error analysis. The four [local workbook reps](examples/caisson/EVAL-DRILLS.md) and their downloads are available under Local Workbook. The six-unit [Caisson build path](examples/caisson/README.md) adds a CSV-to-SQLite verifier, crash-recoverable rollout queue, judge calibration fixture, and checkpointed CPU policy training with paired held-out evaluation. It runs locally without credentials or a GPU.

DSA practice runs in your browser. The first run downloads Python. Drafts, the last selected problem per lesson and solved marks stay in the current tab and are separate for each account. Shuffle favors unsolved problems. These extra reps are optional and do not change course completion or qualify a Unit Boss.

## How to practice

1. **Read the full implementation.** The file label tells you where it belongs. Use the construct table and production failure notes to understand why the code is written that way.
2. **Fold the example away and type it.** Each sprint step reveals only the new lines. Type those lines and everything before them into the blank editor. The two isolated reps use fresh examples. Press **Ctrl/Cmd + Enter** to check your work.
3. **Verify in the right place.** The local syntax checker matches tokens and indentation; it doesn't build or run Go. Use each Build Ticket's terminal commands to verify the real project. Python exercises with a runner execute their tests.
4. **Finish the Unit Boss.** Run the named checks and compare the output with the visible criteria. Boss criteria come from the unit's lessons. Optional Git/PR practice and interview follow-ups are not pass requirements. **Under the Hood / Interview Defense** is for rehearsing how the code works, what breaks, and what you would say in a review or interview.

Sign in from the header with an email code to save progress to your account. Unsubmitted drafts and sprint typing checkpoints survive navigation and reload in the **same browser tab**. They're separated by exercise and account and don't sync to other tabs or devices.

### What AI does (and doesn't do)

On the hosted instance, paid AI features are reserved for the configured owner. Other learners can use the local checks and visible Boss criteria without a paid model.

- **Practice batches:** Generate Batch returns five distinct drills, using authored fallback exercises if generation comes up short. The grader scores against the saved ticket. A flagged or repeatedly incomplete grade records no attempt; an incomplete response may be retried once at provider cost. A miss schedules review in ten minutes. Passing reviews increase the interval from one day up to 32 days. Lock-in is manual.
- **Boss review:** The model grades the pasted evidence; **it does not run your code**. Code, terminal output, criterion feedback, and the verdict are stored with the review. Remove credentials and other sensitive data before submitting.
- **Interview follow-ups:** Answer out loud, reveal the model answer, or use optional written grading when available. This doesn't affect progress.

## Run Snowball Studio locally

Use Node.js 22 or 24. From the **Snowball Studio** repository root:

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>. You can review the curriculum without setting up a database or an LLM. For sign-in, synced progress, or paid AI, copy [`.env.example`](.env.example) to `.env.local` and configure the relevant settings below. Keep real values out of Git.

### Sign-in, storage, and Vercel

Set these server-side variables for the target environment:

| Variable | What it configures |
| --- | --- |
| `DATABASE_URL` | Pooled Neon connection for Studio data. |
| `NEON_AUTH_BASE_URL` | Neon Auth URL for the target branch. |
| `NEON_AUTH_COOKIE_SECRET` | Server-side session cookie secret. |
| `STUDIO_OWNER_EMAIL` | Verified account allowed to use the hosted paid AI features. |

For a **new Studio database**, apply [`db/001.sql`](db/001.sql) then [`db/002.sql`](db/002.sql) with a migration role. The app should connect as a dedicated non-superuser without `BYPASSRLS`.

For public sign-in, enable email sign-in and account creation on the Neon Auth branch and configure the site's trusted origin. Follow [Neon's production checklist](https://neon.com/docs/auth/production-checklist), including custom SMTP. Use test email addresses on preview deployments. To keep Studio owner-only, set `STUDIO_PUBLIC_SIGNUP=false` and redeploy; also disable signup in Neon Auth if the installation is private. The Studio flag does not change Neon settings.

### Optional LLM configuration

| Setting | What to put there |
| --- | --- |
| `LLM_PROVIDER` | `anthropic`, `openai`, `gemini`, or `compatible`. |
| Provider credential | Set `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, or `LLM_API_KEY` respectively. Keep it server-side. |
| Google aliases | Gemini resolves `GEMINI_API_KEY`, `Google_AI_Snowball_Studio`, `GOOGLE_API_KEY`, then `GOOGLE_GENERATIVE_AI_API_KEY`. Set just one. The practice picker defaults to the Google grading catalog. Use `GEMINI_MODELS` or `GOOGLE_MODELS` to override practice defaults. |
| `LLM_BASE_URL` | For a compatible provider, use the trusted HTTPS API root, without the trailing `/chat/completions`. |
| `LLM_FAST_MODEL` / `LLM_REVIEW_MODEL` | Default practice model and optional independent Boss reviewer. Use a model name or `provider/model`. Configure credentials for both providers if you mix them. Without a review tier, Boss review uses the selected practice model. |
| Optional model settings | `LLM_MODEL` is a legacy fallback. Comma-separated `ANTHROPIC_MODELS`, `OPENAI_MODELS`, `GEMINI_MODELS`, or `LLM_MODELS` populate the selector. |

Cost estimates are in [`src/lib/cost.ts`](src/lib/cost.ts). Models with unknown rates are left unpriced.

## Build Idle Engine in its own repository

The **learner's Go repo is not this Next.js app**. Follow the file paths in the tickets. Keep the entry points in `cmd/server`, `cmd/dbprobe`, and `cmd/worker`; put connection setup in `internal/db`, reward math in `internal/reward`, queries in `internal/store`, and HTTP parsing/status mapping in `internal/http`. If you started with a root `main.go`, move it when the ticket introduces `cmd/server/main.go` instead of keeping two copies.

Before running a database command in Bash or WSL2:

1. In the **Idle Engine** repo root, create `.env.example` using the contents shown in Unit 03 and add the supplied `.gitignore` rules. Keep `.env.example` beside `compose.yaml`.
2. Copy the template and load it into the current shell:

   ```bash
   test -e .env || cp .env.example .env
   set -a
   . ./.env
   set +a
   docker compose up -d --wait db
   ```

3. A fresh local volume accepts the development password you set. Use the same password in `DB_PASSWORD` and `DATABASE_URL`; Compose passes `DB_PASSWORD` into the container as `POSTGRES_PASSWORD`. If the volume already exists, use its original password. Editing `.env` does not reset it. Load the file again in each new terminal.
4. Apply the ticket's numbered migrations with `psql` before running the app. App startup opens and probes the pool; it doesn't alter the schema. Use a **separate disposable test database** for integration tests. Check the named test actually reports `PASS`, not `SKIP`. Never commit `.env` or paste a connection string into Boss or PR evidence.

The sprint worker commits its payout and job acknowledgment in one short PostgreSQL transaction. That does not make external calls exactly-once. The Go Backend lease-worker capstone introduces short claims, idempotent execution, and fenced completion.

## Verify changes

From the **Snowball Studio** repository root:

```bash
npm run check
npm run build
```

For browser tests, install Playwright Chromium with `npx playwright install chromium` or set `CHROME_BIN` to your existing executable. Start the build with `npm start -- -H 127.0.0.1`, then run these in a second terminal:

```bash
node tests/browser.mjs
node tests/draft-resume-browser.mjs
```

The browser suite stubs session and practice responses. For a configured deployment, check `/api/health/db`, then smoke-test sign-in, batch generation, answer submission, draft reload, and Boss review with sanitized evidence.

The Go verification runners use Go 1.24+ and accept an optional `GO_BIN` override:

- `node --import tsx tests/idle-project.mjs` assembles and race-tests authored Go packages. To exercise the database-backed path, supply `IDLE_WORKFLOW_DATABASE_URL` for a **fresh disposable PostgreSQL database**.
- `node --import tsx tests/lease-worker.mjs` requires `LEASE_TEST_DB_URL` for a **different fresh disposable PostgreSQL database**. It creates fixture tables and checks the race-enabled crash/recovery test. Recreate the fixture database for each run.

Never point either runner at an existing application or Studio database.

## Contribute to the curriculum

- **Lessons:** [`src/content/tracks/`](src/content/tracks) defines stable lesson IDs, prerequisites, worked examples, prompts, substitution sets, construct notes, and production failure cases. The first substitution drives the worked example; the next two drive the isolated reps.
- **Sprint:** [`src/content/tracks/raven.ts`](src/content/tracks/raven.ts) defines the seven-ticket build path. Keep each Boss requirement traceable to a preceding lesson and keep existing IDs stable so saved progress still resolves.
- **Interview defense:** [`src/content/defense/`](src/content/defense) is keyed by lesson ID so shared lessons reuse the same explanation. New lessons can omit it. Write concrete mechanics, one failure case, a misconception, and a follow-up grounded in the code.
- **Review:** Run structure and graph checks, then read the lessons in order. Make sure file paths, schema names, reference answers, and grading criteria agree. Structural checks don't replace reviewing the learner's actual build path.

References: [Compose networking](https://docs.docker.com/compose/how-tos/networking/), [startup order](https://docs.docker.com/compose/how-tos/startup-order/), [environment interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/), [port publishing](https://docs.docker.com/engine/network/port-publishing/), [Postgres image and PGDATA](https://hub.docker.com/_/postgres), [`pg_isready`](https://www.postgresql.org/docs/17/app-pg-isready.html), [`compose up --wait`](https://docs.docker.com/reference/cli/docker/compose/up/), [Postgres row locks](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS), and [`SKIP LOCKED`](https://www.postgresql.org/docs/17/sql-select.html#SQL-FOR-UPDATE-SHARE).
