# Firebase

Firebase is attached to both Google Cloud projects. It is **not** used for sign-in (see [Authentication](../../engineering/auth/auth.md)).

What uses it:

- **Firestore**: the screenshot Cloud Functions write a document when a module's screenshot is ready, and the frontend listens for it (`frontend/apps/crates/components/js/firebase.js`). That file also initializes Analytics. The Firebase web config in it isn't secret.
- **Hosting**: targets for this book and Storybook (`firebase.json`, `.firebaserc`). Both deploy workflows are disabled (see [CI/CD](../ci-cd/ci_cd.md)).

Leftovers: the pages template (`backend/pages/templates/spa.html`) still loads `firebase-app.js` and `firebase-auth.js` 7.14.2 on the user pages, and `frontend/apps/crates/utils/src/firebase.rs` isn't used.
