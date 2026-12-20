# Snowball Studio

Standalone Next.js curriculum review build. No account, database or provider credentials are needed for this checkpoint. The page includes answer keys and keeps attempts in memory only. Never use real credentials in practice submissions.

## Review locally

Use Node 22 or 24. Run `npm ci`, then `npm run dev`. Open http://localhost:3000. For a production check run `npm run check`, `npm run build`, then `npm start -- -H 127.0.0.1`. With Playwright Chromium installed run `node tests/browser.mjs` against that server. Alternatively set CHROME_BIN to a Chromium executable.

Vercel can import this GitHub repository with the Next.js preset, repository root, and default build command. No secrets are required for review. Hosting, Cloudflare configuration and a live Neon connection are outside this checkpoint.

## Audit

Start with Raven Idle Express. The selector follows prerequisite order without calendar gates. Compare the database probe with the error, context and pool lessons. In Python choose Nested list retrieval and try both drills. The checker compares tokens and indentation against one expected spelling. It does not compile code. Unit bosses are review briefs. Final Boss is an example of the intended later assessment.

Edit src/content/tracks. Each lesson supplies a stable ID, concept, prerequisite IDs, example pattern, ticket pattern, three sets of substitutions (example and two drills), an interview explanation and a token glossary. Numbered slots start at @0. The Express list references the same IDs. The starter sequence covers startup and data basics only. The actual job listing is needed to validate job coverage.

Tests check graph order, token coverage, selected leak cases and PostgreSQL behavior. Lexical checks cannot establish semantic prerequisite closure. Review prompt wording, assumed scaffolding and coverage manually before enabling generated tickets. Root concepts need isolated practice until a prior concept is available.

## Database design

db/001.sql targets an empty PostgreSQL schema. Test it with npm test using embedded PostgreSQL. For later Neon setup use a migration owner and a separate non-owner application role without BYPASSRLS. Grant schema usage and table SELECT and INSERT, plus UPDATE on progress and deficiencies. Keep DATABASE_URL server-only. Pass only a verified login subject into withStudent. Never run student code or SQL on the application database.

Attempts hold evidence. Recommendations link errors to attempts. Continuing or deferring adds an event and preserves history. Assessments store rubric reports. Authentication, live writes, LLM provider routes, scheduling, remediation sessions, full simulation runner and expanded curricula follow the prerequisite review.
