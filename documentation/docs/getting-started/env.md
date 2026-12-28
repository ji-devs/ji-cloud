# .env and secrets

All local configuration lives in one git-ignored `.env` file in the repo root. The backend servers, Task (the `task` commands, run from the repo root) and the frontend build all read it.
{ .lead }

Get the team's `.env` from a teammate. `.env.sample` lists the variables with comments but no secret values.

## Frontend variables

The `LOCAL_*` URLs, `LOCAL_API_AUTH_OVERRIDE` and `LOCAL_CDN_MEDIA_DIR` are covered in [Frontend setup](frontend.md), and the setup check verifies them. They are written into a bundle when it is built, so restart the dev server after a change.

A variable that is already set in your shell wins over the one in `.env`.

## Quoting values

Write every line as `KEY=value`, and **put a value that contains `#`, `$` or `\` in single quotes**:

```sh
LOCAL_CDN_MEDIA_DIR='E:\ji\ji-cloud-media'
```

Task reads `.env` first, with its own loader, and hands the values to the frontend build and the servers, which would each read the file a little differently. These lines don't mean the same to all of them:

| Line | What goes wrong |
|---|---|
| `KEY="C:\Users\me"` | Task drops the backslashes (except in `\n` and `\r`) |
| `KEY=abc#def` | Task keeps the whole value, the others cut it at the `#` |
| `KEY="a$HOME"`, `KEY=a$HOME` | Task fills in the variable, the others may keep the text |
| `KEY: value` | Task reads it as an assignment, not all the others do |

`task tasks:check-env` finds such lines and prints their key and line number, never a value. The tasks that start a server or build the frontend run it first, and so does `task setup`.

## Backend secrets

The servers need secrets such as the database password, `TOKEN_SECRET`, and keys for Algolia, SendGrid, Stripe and Google OAuth. They get them in one of two ways:

=== "From Secret Manager (default)"

    Each secret is read from Google Secret Manager under the same name (`projects/<project>/secrets/<NAME>/versions/latest`).

    - **Locally**, the server authenticates with the service-account JSON file that `GOOGLE_APPLICATION_CREDENTIALS_DEV_SANDBOX` points to (for the `local` and `sandbox` targets), or `GOOGLE_APPLICATION_CREDENTIALS_DEV_RELEASE` (for `release`). By convention these files live in a git-ignored `_secret-keys/` folder in the repo root.
    - **On Cloud Run**, the service uses its own account.

=== "From .env"

    Set `DISABLE_GOOGLE_CLOUD=true`, and the server reads the same names from `.env` instead. `PROJECT_ID` is then required too.

    The smallest fully local setup is:

    ```sh
    DISABLE_GOOGLE_CLOUD=true
    PROJECT_ID=...
    TOKEN_SECRET=...      # 32 bytes, hex
    DATABASE_URL=postgres://postgres:password@localhost/ji-jicloud-dev
    LOCAL_API_PORT=8080
    LOCAL_PAGES_PORT=8081
    ```

**Required:** `TOKEN_SECRET` (32 bytes, hex), and `DB_PASS` for a database behind the [proxy](database.md#sandbox-or-release-through-the-proxy), or `DATABASE_URL` for a local one. Locally, `LOCAL_API_PORT` and `LOCAL_PAGES_PORT` are required too.

**Optional:** everything else. If one is missing, the server logs a warning and turns that feature off (search, email, payments, ...).

The complete list of backend variables is `backend/ji_core/src/env/keys.rs`. When you add one that the live site needs too, add its name to [Production readiness](../operations/production-readiness.md#secrets).

### ClassMate

| Variable | |
|---|---|
| `CLASS_PASSWORD_KEY` | Encrypts the passwords and card codes of students in ClassMate classes. 32 bytes, as hex (`openssl rand -hex 32`). Optional: without it, every `/v1/class…` route returns 501. Use a different value on each server, and don't change it: a new key makes every student password and printed card unreadable. |

### Suggestions in Word Puzzles and Say It, and the AI Creator

| Variable | |
|---|---|
| `ANTHROPIC_API_KEY` | Claude API key for suggested words and crossword clues in the Word Puzzles editor, for things to say in Say It, and for the AI Creator (Assess & Review JIGs: chat, reading sources, building the question bank). It also checks what "Generate with AI" makes in the image picker, and uploaded [Custom Activities](../architecture/how-it-runs/html-packages.md). Optional: without it, `POST /v1/word-puzzles/suggest-words`, `/v1/word-puzzles/suggest-clues` and `/v1/say-it/suggest` return 501 and the editors hide their suggestion controls. Tests use a fake model and never need it. |
| `ANTHROPIC_MODEL` | The Claude model. Optional, defaults to `claude-sonnet-5-5`. It must be a current model that accepts `output_config.effort` (Sonnet 5.5, Haiku 5.5, Opus 5.5): requests send an effort and no `temperature`. The AI Creator builds with this model; its chat turns always use the faster `claude-haiku-5-5`. |
| `AI_CREATOR_MOCK` | Set to `1` to run the AI Creator against a built-in fake model: no key, no cost, the same answers every time. For local development and the `/asset/edit/ai-creator/debug` page. Never set it on a deployed server. |

### Edit a copy with AI (admin images)

| Variable | |
|---|---|
| `GEMINI_API_KEY` | Gemini API key (Google AI Studio). Nano Banana 3 has no free tier, and the Gemini API is billed separately from Cloud usage: on a Prepay billing account every call needs a positive prepaid balance (AI Studio → Billing → Buy credits), or it answers 402 for every key on that account for "Edit a copy with AI" on the admin Label Images page: the assistant edits pictures with Gemini, which fetches each picture by URL. Required for the feature: without it, or without S3 or `ANTHROPIC_API_KEY`, every `/v1/image/…/ai-edit…` route returns 501 and the admin hides the feature. Tests use fakes and never need it. |
| `GEMINI_IMAGE_MODEL` | The Gemini image model for AI edits. Optional, defaults to `gemini-nano-banana-3`. Costs are computed at Nano Banana 3's prices (`service/gemini.rs`); add a row there for a model priced differently. |
| `RECRAFT_API_KEY` | Recraft API key for "Edit a copy with AI": the assistant generates a brand-new picture with Recraft (text to image) when the admin wants the picture replaced outright. "Generate with AI" in the image picker draws with it too. Optional: without it the assistant only edits (Gemini), and Generate answers 501. The assistant also uses `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL`. Tests use fakes and never need it. |

*Checked against the code on 2026-12-25.*
