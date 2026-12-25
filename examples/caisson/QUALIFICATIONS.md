# Caisson qualification pilot

Open **Applied AI & Post-Training → RL Environment & Eval Engineering** in Snowball Studio. Q01 covers subprocess reports and verdicts; Q02 verifies the committed SQLite artifact from a separate connection. Both continue into the same import-and-reconcile project. The prerequisite is working Python, SQL, and Git; the demo starts with evaluation mechanics, not syntax drills. Q03–Q12 are roadmap entries, not playable qualifications.

1. Predict and run the demo locally with Python 3.11 or later.
2. Complete the guided fixture, then rebuild each variation in a blank editor. Use its file target and verification command.
3. Submit a verdict, the exact evidence from the fixture, and your reasoning. Snowball doesn't execute submitted code. The owner’s qualification defense is also graded for technical reasoning, not exact wording.
4. Qualify on every fixture in the stage to unlock the next stage. Failed verdicts or evidence do not advance anything; Q02 stays locked until Q01 qualifies. Model unavailability leaves owner progress unchanged.

## Preview setup

- Guests can read Q01's demo. Submission and saved history use Snowball's existing verified-email sign-in and the existing database: `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, and `DATABASE_URL`, with `db/001.sql` already applied. No Caisson-only migration or secret is needed. Use an isolated database on new preview installs.
- Hosted LLM defense grading follows the current owner-only policy: configure `STUDIO_OWNER_EMAIL` and the existing `LLM_PROVIDER` / `LLM_MODEL` with that provider's credential (see `.env.example`). Other verified learners get deterministic verdict/evidence checks, not an LLM assessment of their prose.
- Caisson saves the active stage, weak spots, and the latest 16 exchange pairs per qualification. State uses namespaced, account-scoped rows in the existing attempts table, not Ask Mentor threads or general progress flags. Only authored prompts, hints, and feedback show in the pilot's transcript; the model cannot send chat text or advance the stage.
