# Firebase

Firebase is attached to both Google Cloud projects. It is **not** used for sign-in (see [Authentication](../backend/auth.md)).

What uses it:

- **Firestore**: the screenshot Cloud Functions write a document when a module's screenshot is ready, and the frontend listens for it (`frontend/apps/crates/components/js/firebase.js`). That file also initializes Analytics. The Firebase web config in it isn't secret.
- **Hosting**: the docs sites `ji-cloud-sandbox-docs` and `ji-cloud-docs` serve this book at `/book/` and the `shared` crate docs at `/crate/shared/`, deployed by `documentation.yml` (see [CI/CD](ci-cd.md)). `firebase.json` also redirects the old mdBook page URLs (`/book/.../*.html`) to their new pages. The Storybook sites are configured there too, but their deploy workflow is disabled.

Leftovers: the pages template (`backend/pages/templates/spa.html`) still loads `firebase-app.js` and `firebase-auth.js` 7.14.2 on the user pages, and `frontend/apps/crates/utils/src/firebase.rs` isn't used.
