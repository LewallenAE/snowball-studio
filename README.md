# Snowball Studio

Raven Idle Express is the default seven-ticket Go build sprint: boot a repo, calculate rewards, persist a player, apply a claim once per request, expose one endpoint, make elapsed-time claims safe under concurrency, and recover a crashed Postgres worker. Each ticket builds on the same repo. Go Backend stays a separate 90-lesson reference; queue leases, external side effects, feed pagination and benchmarking are follow-ons. Python & DSA is the Python-only interview track, with separate manipulation and full-pattern practice. Neither track requires completing the other.

## Practice and data

1. Read the example, its failure mode and the construct table. Treat snippets as fragments in the stated context. Package imports, surrounding functions, fixtures and existing inputs may be supplied.
2. Try both isolated prompts. Cmd/Ctrl + Enter checks tokens and indentation locally. These checks do not compile or execute code.
3. Sign in with the verified owner email. Generate Batch requests five tickets. The server filters out leaks and duplicates, retries small sets twice, and fills remaining slots with distinct exercises from the lesson material. Numbered buttons reopen any drill in the batch. Unsubmitted drafts are kept while moving between drills on the same card. Next Queued Drill works from local state. The selected practice LLM grades every batch answer against the saved ticket. It receives a reference solution and concept names without lesson examples. The ticket takes precedence over the reference. New feedback identifies the scorer. A pass with blank feedback is preserved. An incomplete grade triggers one automatic retry with the same model, which may incur another provider charge. A ticket flagged as ungradable or a second incomplete grade records no attempt or miss. Explanations count as attempts. A miss schedules review in ten minutes. Success increases the interval from one day up to 32 days. Lock-in is a manual marker.
4. Paste code and test output for a unit boss. The review provider assesses the submitted evidence without executing code. Remove secrets and sensitive data first. The database stores the code, terminal output, per-criterion report and verdict. Reopen the boss to see the latest saved review.

## Vercel configuration

Use the existing Next.js project and server-only environment variables. Retain DATABASE_URL (pooled Neon URL), NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET and STUDIO_OWNER_EMAIL. Keep the existing trusted origin, owner check and dedicated RLS application role. No migration or grant changes are needed on the configured installation.

Set LLM_PROVIDER to anthropic, openai, gemini or compatible. Set the corresponding ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY or LLM_API_KEY. For compatible providers also set LLM_BASE_URL to the trusted HTTPS API root before /chat/completions.

LLM_FAST_MODEL selects generation, code grading and explanations. LLM_REVIEW_MODEL selects the boss reviewer independently. Use a bare model name for the primary provider or provider/model to route across providers. Configure keys for both providers when mixing. Choose model IDs available to the account. Optional comma-separated lists ANTHROPIC_MODELS, OPENAI_MODELS, GEMINI_MODELS and LLM_MODELS populate additional choices. LLM_MODEL remains a legacy fallback. Without a review tier the selected practice model handles reviews. Rates in src/lib/cost.ts are estimates. Unknown rates remain unpriced.

## Run and test

Use Node 22 or 24 and npm ci. Run npm run dev for development. Run npm run check and npm run build for verification. Start the production build with npm start -- -H 127.0.0.1 and run node tests/browser.mjs in another terminal with Playwright Chromium installed or CHROME_BIN set. Browser tests stub sessions and practice responses. Unit tests use PGlite and provider fixtures. For a live smoke test check /api/health/db, sign in, generate a batch, submit, reload and review a boss with sanitized evidence.

## Authoring

Edit src/content/tracks. Each lesson supplies a stable ID, name, earlier prerequisites, example and prompt templates, three substitution sets, an interview line, hand-authored construct~role~consequence triples and a production failure. The first substitution set drives the worked example. The next two drive the isolated reps. Express is authored explicitly in raven.ts; it does not expand the backend prerequisite graph. Later unit bosses expect only the concepts in the worked build path. Go snippets are contextual examples and syntax drills are not execution tests. Tests check graph closure, card structure, selected SQL behavior, RLS, model routing, retries and pricing. Lexical scope checks are a filter. Review lesson sequencing and generated feedback for semantic correctness.

### Under the Hood / Interview Defense

Use the collapsed section after a worked example to rehearse why it works: answer the follow-ups out loud, then reveal the mechanics, concrete failure mode, misconception, and model answer. It does not affect practice scores or progress. The content is keyed by lesson ID in `src/content/defense/`, so shared lessons reuse the same defense. New lessons can omit it until they have been written; cards without entries and boss tickets render no panel.

Compose reference: [networking and service names](https://docs.docker.com/compose/how-tos/networking/), [startup order](https://docs.docker.com/compose/how-tos/startup-order/), [environment interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/), [port publishing](https://docs.docker.com/engine/network/port-publishing/), [the official Postgres image and PGDATA](https://hub.docker.com/_/postgres), [pg_isready](https://www.postgresql.org/docs/17/app-pg-isready.html), and [compose up --wait](https://docs.docker.com/reference/cli/docker/compose/up/).

Raven Idle reliability references: [Postgres row-level locks](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS) and [queue selection with SKIP LOCKED](https://www.postgresql.org/docs/17/sql-select.html#SQL-FOR-UPDATE-SHARE). The sprint worker keeps all work inside one short Postgres transaction. It is not a recipe for exactly-once external side effects.
