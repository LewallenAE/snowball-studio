# Snowball Studio

Next.js training site with public curriculum review and private, single-owner AI drills. Public exercises are temporary. Private drills, attempts, error counts and recommendations persist in PostgreSQL.

## Production setup

1. In the existing Neon database, run db/001.sql only if the studio schema is absent. Run db/002.sql as migration owner for generated drills. For a restricted role grant USAGE on studio, SELECT and INSERT on all six existing tables and studio.drills, and UPDATE on studio.progress and studio.deficiencies. Use a dedicated application role without BYPASSRLS.
2. Import LewallenAE/snowball-studio into Vercel as Next.js, root directory, production branch main. If already imported, use the existing project. Set server environment variables in Production, then deploy the latest commit.
3. Set DATABASE_URL to the pooled Neon connection string. Set STUDIO_ACCESS_TOKEN to a unique random password of at least 32 ASCII characters, e.g. the output of `openssl rand -hex 32`. This grants full access to one shared learner profile. Never prefix secrets with NEXT_PUBLIC_.
4. For OpenAI set OPENAI_API_KEY. Defaults are LLM_PROVIDER=openai and LLM_MODEL=gpt-4.1-mini. For gemini or anthropic set LLM_PROVIDER and LLM_MODEL explicitly with GEMINI_API_KEY or ANTHROPIC_API_KEY. Never paste provider keys or database credentials into drills.
5. Visit /api/health/db and check connected, schemaReady and drillsReady. In AI drills, enter the studio password, choose Saved drills to check database access without provider cost, then Generate drill. Submit an answer and reopen Saved drills to confirm persistence. Lock clears the password from React state.

The provider generates a scenario and template substitutions. The server constructs the solution and compares tokens. Answers are not sent to the model. Feedback and remediation suggestions are rule-based. Live tutoring, AI grading, cross-concept simulations and multi-user sign-in remain future work.

## Review locally

Use Node 22 or 24. Run `npm ci`, then `npm run dev`. Open http://localhost:3000. For a production check run `npm run check`, `npm run build`, then `npm start -- -H 127.0.0.1`. With Playwright Chromium installed run `node tests/browser.mjs` against that server. Alternatively set CHROME_BIN to a Chromium executable.

## Audit

Start with Raven Idle Express. The selector follows prerequisite order without calendar gates. Compare the database probe with the error, context and pool lessons. In Python choose Nested list retrieval and try both drills. The checker compares tokens and indentation against one expected spelling. It does not compile code. Unit bosses are review briefs. Final Boss is an example of the intended later assessment.

Edit src/content/tracks. Each lesson supplies a stable ID, concept, prerequisite IDs, example pattern, ticket pattern, three sets of substitutions (example and two drills), an interview explanation and a token glossary. Numbered slots start at @0. The Express list references the same IDs. The starter sequence covers startup and data basics only. The actual job listing is needed to validate job coverage.

Tests check graph order, token coverage, selected leak cases and PostgreSQL behavior. Lexical checks cannot establish semantic prerequisite closure. Review prompt wording, assumed scaffolding and coverage manually before enabling generated tickets. Root concepts need isolated practice until a prior concept is available.


## Switching models

Set production variables in Vercel and redeploy once per configuration change. In AI drills enter the studio password, click **Load models**, and select a configured model. Generation defaults to the first available model. Each saved drill records its provider and model.

For a Chat Completions compatible service set LLM_PROVIDER to compatible, LLM_BASE_URL to the trusted API root (e.g. https://provider.example/v1), LLM_API_KEY to that endpoint's bearer key and LLM_MODELS to comma-separated model IDs. The server appends /chat/completions. The model must return text containing JSON. Local development also accepts a loopback server without credentials. Vercel needs a reachable HTTPS endpoint.

Native providers use OPENAI_API_KEY, GEMINI_API_KEY and ANTHROPIC_API_KEY with OPENAI_MODELS, GEMINI_MODELS and ANTHROPIC_MODELS respectively. LLM_MODEL remains a fallback for the default provider. Use separate keys for each service. Never put model keys in the studio password field.
