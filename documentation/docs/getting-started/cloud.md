# Claude Code in the cloud

Claude Code can work on this repo from [claude.ai/code](https://claude.ai/code), on a virtual machine that Anthropic runs. The machine is set up by a **cloud environment**, which each person creates once for themselves.
{ .lead }

## Create the environment

At [claude.ai/code](https://claude.ai/code), open the environment selector under the message box and choose **New environment**. Fill in:

**Network access**: **Limited**, with **Allow package managers** checked, and these allowed domains:

```text
sandbox.jigzi.org
*.sandbox.jigzi.org
media.jigzi.org
legacy.jigzi.org
*.algolia.net
*.algolianet.com
insights.algolia.io
europe-west1-ji-cloud-developer-sandbox.cloudfunctions.net
pixabay.com
cdn.pixabay.com
external.api.recraft.ai
img.recraft.ai
www.gstatic.com
ka-p.fontawesome.com
js.stripe.com
embed.dicta.org.il
www.sefaria.org
www.hebcal.com
```

The live site's API is left out on purpose. So are Sentry and Mixpanel, so test runs don't end up in the statistics.

**Setup script**: the contents of `build-utils/claude-cloud/setup.sh`. After a change to that file, paste it again.

**Environment variables**: the lines of your `.env` that have a value. This copies them on macOS, without the comments and the values that have no use there:

```sh
grep -E '^[A-Za-z0-9_]+=.' .env | grep -vE '^(ANTHROPIC_API_KEY|FONTAWESOME_NPM_AUTH_TOKEN|SENTRY_DSN_API|MIXPANEL_PROJECT_TOKEN|LOCAL_CDN_[A-Z]+_DIR)=' | pbcopy
```

!!! warning "Keep the environment to yourself"

    Anyone who can use the environment can read its variables, and with `LOCAL_API_AUTH_OVERRIDE` they act as you on sandbox. Don't share it.

!!! warning "Triage issues in an environment without variables"

    The repo is public, so anyone can write an issue or comment, including text meant to trick Claude into posting your keys. The allowed domains don't prevent that, because GitHub is always reachable. For issues and other people's pull requests, create a second environment with the same network access and setup script but **no environment variables**: that work doesn't need them.

Then start a session with only the `ji-cloud` repo: with more than one, the session hook below doesn't run.

## What happens when a session starts

1. The setup script installs Task, nightly Rust, `sqlx` and `actionlint`, and makes Node 24 and Chrome usable. The result is cached for about two days.
2. `.claude/hooks/cloud-session-start.sh` installs the npm packages, starts Postgres with the database that `DATABASE_URL` names, and tells Claude what is different there. It does nothing on your own computer.

## Issues and pull requests

Claude can triage, comment on and close issues, and open and merge pull requests, with the access of the GitHub account you connected. Only the `gh pr` and `gh issue` commands are blocked; the session hook tells Claude what to use instead.

## What doesn't work there

- You can't open Claude's `localhost` links. Claude tests in Chrome on the machine and shares screenshots.
- `ANTHROPIC_API_KEY` is withheld from programs. Use `AI_CREATOR_MOCK=1` for the AI Creator.
- Claude can't delete branches on GitHub.
- There is no `gcloud` login, so no sandbox database (`task api:dev-proxy`) and no deploying by hand. Merging still deploys.
