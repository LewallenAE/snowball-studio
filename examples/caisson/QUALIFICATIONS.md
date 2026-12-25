# Caisson RL Environment & Eval Engineering Curriculum

Open **Applied AI & Post-Training → Curriculum**, or visit `/#caisson` to resume. Snowball Studio follows the build specification in the repo.

1. Task Spec & Problem Contract
2. Rollout Execution & Sandbox
3. Grading & Verification
4. Scoring & Aggregation
5. Error Analysis

The 26 subprocesses each include Remember, Understand, Apply, Analyze, Evaluate, and Create. Read the reference, choose **Hide Reference & Start Drill**, and submit the requested deliverable. A separate interview probe must pass before the next tier opens. Passing the Create interview unlocks the next subprocess.

The final subprocess asks you to choose the next loop. Repair measurement on a fixed checkpoint when validity is compromised. Iterate on the agent only when the evaluation evidence supports that decision.

Local Workbook contains the four project reps and downloads. Legacy Units contains the six original lesson units.

## Local setup

Apply `db/001.sql` to the configured database. Set `DATABASE_URL`, `NEON_AUTH_BASE_URL`, and `NEON_AUTH_COOKIE_SECRET` for saved progress. Free-response grading uses existing owner-enabled model access. Set `STUDIO_OWNER_EMAIL`, the model provider and its credentials as described in `.env.example`. Run `npm run dev` and sign in with the verified owner email. Guests can preview the first subprocess.

Progress and transcripts are saved per account and subprocess. The former Q01–Q02 records stay in their original namespace. The new curriculum starts at Stage 1 because the pilot used a different sequence and different mastery criteria.
