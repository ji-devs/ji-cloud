# Firebase

Firebase is attached to both Google Cloud projects. It's used for screenshot notifications (and used to host this book), **not** for sign-in (see [Authentication](../backend/auth.md)).
{ .lead }

## What uses it

- **Firestore**: the screenshot Cloud Functions write a document when a module's screenshot is ready, and the frontend listens for it (`frontend/apps/crates/components/js/firebase.js`). That file also initializes Analytics. The Firebase web config in it isn't secret.
- **Hosting** (no longer updated): the docs sites `ji-cloud-sandbox-docs` and `ji-cloud-docs` still serve the old mdBook version of this book, last deployed in 2025. The book now publishes to GitHub Pages instead (see [CI/CD](ci-cd.md)). `firebase.json` is kept with redirects from the old page URLs to the new ones, in case the Firebase sites are used again. The Storybook sites are configured there too, but nothing deploys them.

## Leftovers

The pages template (`backend/pages/templates/spa.html`) still loads `firebase-app.js` and `firebase-auth.js` 7.14.2 on the user pages, and `frontend/apps/crates/utils/src/firebase.rs` isn't used.
