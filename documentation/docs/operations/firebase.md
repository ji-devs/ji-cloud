# Firebase

Firebase is attached to both Google Cloud projects. It's used for screenshot notifications (and used to host this book), **not** for sign-in (see [Authentication](../backend/auth.md)).
{ .lead }

## What uses it

- **Firestore**: the screenshot Cloud Functions write a document when a module's screenshot is ready, and the frontend listens for it (`frontend/src/lib/firebase.ts`; the SDK and the web config are in `firebase-sdk.ts` beside it). It also initializes Analytics. The web config isn't secret.
- **Hosting** (no longer updated): the docs sites `ji-cloud-sandbox-docs` and `ji-cloud-docs` still serve the old mdBook version of this book, last deployed in 2025. The book now publishes to GitHub Pages instead (see [CI/CD](ci-cd.md)). `firebase.json` is kept with redirects from the old page URLs to the new ones, in case the Firebase sites are used again.

## Leftovers

The pages template (`backend/pages/templates/spa.html`) still loads `firebase-app.js` and `firebase-auth.js` 7.14.2 on the user pages. The frontend doesn't use them.
