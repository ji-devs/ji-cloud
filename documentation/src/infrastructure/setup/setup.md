# Setup

What you need to work on the project, and how the cloud side is configured.

For day-to-day development:

- [Frontend](./requirements/frontend.md): tools, `.env` and npm dependencies for the frontend apps
- [Backend](./requirements/backend.md): tools for running the API and pages servers locally
- [.env](./config/dot_env.md): how local settings and secrets are loaded
- [Database](./database/database.md): a local Postgres, or a proxy to the cloud databases

How the deployed system is set up (mostly done once, in vendor consoles):

- [Google Cloud](./google_cloud/google_cloud.md), [CI/CD](./ci-cd/ci_cd.md), [Fastly](./fastly/fastly.md), [Media](./media/media.md), [CORS](./cors/cors.md), [Firebase](./firebase/firebase.md)

Console steps (IAM roles, bucket permissions, Fastly settings) can't be checked from the repo, so they're marked where the book still describes them.
