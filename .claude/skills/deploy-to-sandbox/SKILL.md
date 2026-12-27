---
name: deploy-to-sandbox
description: Take finished work all the way to the sandbox site - check it, commit, open a pull request, get CI green, merge, and confirm the deploy. Use when someone says "deploy to sandbox", "put this on sandbox", "ship it", "get this merged" or "open a PR" for the work on the current branch. Not for running the app locally, releasing to the live site (master), or someone simply saying they're finished without asking to deploy.
---

# Deploy to sandbox

Merging a pull request into `sandbox` is what deploys it, to
https://sandbox.jigzi.org. Asking to deploy to sandbox is permission to do every
step below, including the merge. If they only asked for a pull request, or want
someone to look first, stop after step 5 and give them the link.

Never deploy by hand with the `task deploy:sandbox-*` tasks. If they want the
live site, explain that it's updated by merging `sandbox` into `master` on
GitHub, which is a separate decision.

In a cloud session, `gh pr` doesn't work: use the built-in GitHub tools or `gh api`
(the commands are in `.claude/hooks/cloud-session-start.sh`).

Handle routine problems yourself. Stop and ask only when it needs a decision
from them, for example:

- there are changes that don't seem to be part of this work
- a merge conflict where both sides matter
- a risk to saved data that they haven't already agreed to
- you and the tech lead still disagree on a must-fix after hearing each other out

## 1. See what's going out

- Run `git fetch --prune origin` and `git status`, and read the diff against
  `origin/sandbox`, including uncommitted and untracked files.
- If the work is sitting on `sandbox`, move it to a new branch. If the current
  branch was already merged, do the same from the latest `origin/sandbox`.
- If `sandbox` has moved on, merge `origin/sandbox` into the branch. Don't
  rebase or force-push a branch that's already on GitHub.
- If the diff touches `policy.js`, `file-types.json` or `cdn/` in
  `backend/html-packages`, merging isn't enough: Fastly keeps the old rules until
  a person runs a script. Tell them now, and say it in the pull request.

## 2. Check it

- Look for secrets, debugging leftovers and code that's no longer used.
- Follow "Before calling something done" in `CLAUDE.md`, for the parts that
  changed. Don't repeat checks that already passed on the same code.

## 3. Commit and push

Give each feature or fix its own commits, with messages in the style of
`git log`, such as `feat(cards): upload word lists`. Then push the branch.

## 4. Get a review

Run these at the same time, before the pull request goes up. Skip what doesn't
apply, or what the person said to skip ("just push it" skips both). Don't repeat
one that has already passed on the same code.

- **`tech-lead`**, for any change to how something works. Skip it for trivial
  changes, such as wording, docs or small styling.
- **`user-tester`**, when the change affects how something works for the people
  using it. Skip it for wording and small styling, unless you think it's risky.
  Start the app with the `frontend-dev` skill first.

Give the tech lead the goal, what was agreed, and where the diff is. Leave out
your reasoning and your doubts, so it forms its own view. Give the tester what
changed, who it's for, the link, and what to leave alone.

**Must-fixes hold up the pull request; suggestions don't.** For each must-fix,
fix it, or explain to the same agent (with `SendMessage`) why you think it's
wrong. Settle it on the merits: don't give in just to finish, or ignore it. Send
fixes back to the tech lead, and retest only what they affect.

If you can't agree, stop and give the person both positions in plain language,
with what each would mean for them.

## 5. Open the pull request

Use `gh pr create --base sandbox`, or update the pull request if the branch
already has one. Write the description in plain language:

- what changes for the people using it, for each feature or fix (start from the
  agreed plan if there was one, updated to match what was built)
- any risks or shortcuts
- what was reviewed and tested, and what wasn't

## 6. Get CI green and merge

- Wait for the `CI` check. If it fails, read the log, fix the cause and push
  again. Never bypass it, or change a check just to make it pass.
- Merge with `gh pr merge --merge --match-head-commit <sha>`, so only the
  commit that passed gets merged.

## 7. Confirm the deploy

- Find the workflows started by the merge commit with
  `gh run list --branch sandbox --commit <merge sha>`, and wait for them in the
  background. The frontend usually takes a few minutes, and the API and pages
  servers up to about 11. Changes outside the deployed code start none.
- Deploys of the same part take turns, so one may wait for an earlier merge. If
  yours is cancelled, a newer merge replaced it and will deploy your change too:
  wait for that run instead.
- If one fails, read the log, say what's affected, and fix it with a new pull
  request.
- If Fastly's rules changed (step 1), give the person the steps under "Changing
  the rules" in `documentation/docs/architecture/how-it-runs/html-packages.md`.
  It isn't live until their run ends with `Done`.
- Go back to an up-to-date `sandbox` and delete the merged branch, as
  `CLAUDE.md` describes.

Finish with a short summary: what's on sandbox now, the page to see it on, the
pull request link, and what wasn't tested. Don't say it's live until its
workflows have succeeded.
