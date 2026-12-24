import type { TeamReviewRep } from "../content/types";

export function TeamReview({ rep }: { rep: TeamReviewRep }) {
  const {
    branch,
    stagePaths,
    commitMessage,
    title,
    evidence,
    review,
    response,
    workedExample,
  } = rep;
  return (
    <article
      aria-label="Team Workflow: Git and Pull Requests"
      className="team-workflow"
    >
      <h2>Team Workflow: Git and Pull Requests</h2>
      <p>
        Practice handing off this ticket for review. This is separate from boss
        grading and does not post anything to GitHub for you.
      </p>
      <details open={workedExample}>
        <summary>
          {workedExample
            ? "Worked example: your first pull request"
            : "Branch, test and open a PR"}
        </summary>
        {workedExample && (
          <>
            <h3>Before you start</h3>
            <p>
              Work in your own Idle Engine repo, not the Snowball Studio repo.
              Start with Git installed and a clean, committed <code>main</code>.
              Starting from scratch? Create a private GitHub repo with a README,
              clone it, and open a terminal in that checkout. That gives you a
              baseline commit and an <code>origin</code> you can push to. If you
              already have uncommitted work, save it on your existing branch
              before switching. If you've already implemented this boss, use a
              small docs or test improvement that isn't on <code>main</code>{" "}
              yet.
            </p>
            <p>
              No GitHub account or reviewer needed for the simulation. For a new
              local-only repo, create a folder and a README.md, then make the
              starting commit:
            </p>
            <pre>
              <code>{`git init -b main
git add -- README.md
git commit -m "Start the idle engine repo"`}</code>
            </pre>
            <p>
              If Git asks for your name and email, configure your Git identity
              first. Keep your branch and commits locally, and draft the PR and
              review reply in a local note.
            </p>
          </>
        )}
        <ol className="team-workflow-steps">
          <li>
            <h3>Start from a clean branch</h3>
            <p>
              If <code>git status --short</code> lists any changes, deal with
              them on the current branch first.
            </p>
            <pre>
              <code>{`git status --short
git switch main`}</code>
            </pre>
            <p>
              If using GitHub and main tracks origin, sync with{" "}
              <code>git pull --ff-only</code>. Stop if Git reports a conflict or
              divergence. Then make your ticket branch:
            </p>
            <pre>
              <code>{`git switch -c ${branch}`}</code>
            </pre>
          </li>
          <li>
            <h3>Make the change and run the checks</h3>
            <p className="team-workflow-evidence">
              <strong>Evidence:</strong>
              <span>{evidence}</span>
            </p>
          </li>
          <li>
            <h3>Stage, review, commit, and push</h3>
            <p>
              From your repo root, run these one line at a time after the checks
              pass. Use your actual filenames if they differ, and skip the last
              line if you’re practicing without a GitHub remote.
            </p>
            <pre aria-label="Git commands for this ticket">
              <code>{`git status -sb
git add -- ${stagePaths.join(" ")}
git diff --staged
git commit -m "${commitMessage}"
git push -u origin ${branch}`}</code>
            </pre>
            <ul>
              <li>
                <code>git status -sb</code> shows your branch plus changed and
                new files. Check you’re on your boss branch before committing.
              </li>
              <li>
                <code>git add --</code> stages only the named paths for the next
                commit. The <code>--</code> ends the options, so Git treats what
                follows as paths. Don’t add your local <code>.env</code>.
              </li>
              <li>
                <code>git diff --staged</code> shows exactly what the next
                commit will contain. Stop and fix it if the diff includes
                something unintended.
              </li>
              <li>
                <code>git commit -m</code> saves the staged changes to your
                current branch with the message you provided.
              </li>
              <li>
                <code>git push -u origin</code> publishes the branch to GitHub
                and sets its upstream. Use plain <code>git push</code> for later
                commits on that branch.
              </li>
            </ul>
          </li>
          <li>
            <h3>Open a pull request</h3>
            <p>
              Open a pull request with <code>main</code> as the base and your
              boss branch as the compare branch.
            </p>
            <p>
              <strong>Local practice:</strong> Write the same PR draft with{" "}
              <code>git diff main...HEAD</code> open.
            </p>
          </li>
        </ol>
        <h3>PR title</h3>
        <p>{title}</p>
        <h3>PR description</h3>
        <pre>
          <code>
            {workedExample
              ? `What broke / was missing: No runnable entry point.
What changed: Add the Go module and main command.
How I proved it: Ran go run . → engine ready (substitute your actual output).`
              : `What broke / was missing:
What changed:
How I proved it (command and observed result):`}
          </code>
        </pre>
        {workedExample && (
          <small>
            References:{" "}
            <a href="https://git-scm.com/docs/git-switch">
              Git branch commands
            </a>
            {" · "}
            <a href="https://docs.github.com/en/get-started/using-github/github-flow">
              GitHub flow
            </a>
            .
          </small>
        )}
      </details>
      <details>
        <summary>Simulate a teammate’s review</summary>
        <h3>Reviewer feedback</h3>
        <p>{review}</p>
        <h3>Your next step</h3>
        <p>
          Write your reply first. Then make the follow-up if needed, rerun the
          relevant check, and commit and push to the same branch. If the code
          already answers the comment, point to the evidence and update the PR
          description instead of making a needless commit.
        </p>
        <details>
          <summary>Reveal a suggested response</summary>
          <p>{response}</p>
          {workedExample && (
            <>
              <pre>
                <code>{`git add -- README.md
git diff --staged
git commit -m "Document the local startup check"
git push`}</code>
              </pre>
              <p>
                Example reply: “Updated the README. From the module root,
                <code> go run .</code> printed <code>engine ready</code>.” For
                local-only practice, skip the push.
              </p>
            </>
          )}
        </details>
        <h3>Before you merge</h3>
        <p>
          Before merging in your own repo, check that the PR diff matches the
          ticket, the required checks pass, and the review is addressed. In a
          real team repo, follow its approval rules. After merging, sync
          <code> main</code> before branching for the next boss.
        </p>
      </details>
    </article>
  );
}
