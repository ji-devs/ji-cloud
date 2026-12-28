// The Firebase library behind the live screenshot updates (frontend/apps/crates/components/js/firebase.js).
//
// Owns: the Firebase app of a page, its analytics and its Firestore subscriptions. Nothing starts before the first live
// thumbnail listens; then the app, the analytics (Google's tag, sent by the library itself) and Firestore start at once.
// Only the bundles that start with useFirebaseScreenshots carry the library: asset/play, asset/edit and admin, whose old
// bundles did. No other bundle may import this file.
// External contract: the two Firebase projects below; the public web keys are part of every page that uses them.
// Consumers: pages/asset/play/start.tsx, pages/asset/edit/router.tsx, pages/admin/router.tsx. Cases: firebase-sdk.test.ts, with a fake library.
import { getAnalytics } from "firebase/analytics";
import { initializeApp, type FirebaseApp, type FirebaseOptions } from "firebase/app";
import { doc, getFirestore, onSnapshot, type Firestore } from "firebase/firestore";
import { REMOTE_TARGET } from "./env";
import { setScreenshotSource } from "./firebase";

const RELEASE_CONFIG: FirebaseOptions = {
  apiKey: "AIzaSyB1aDTWI5nez8SJe6oGp-o2LErxAEDSktQ",
  authDomain: "ji-cloud.firebaseapp.com",
  databaseURL: "https://ji-cloud.firebaseio.com",
  projectId: "ji-cloud",
  storageBucket: "ji-cloud.appspot.com",
  messagingSenderId: "516631917755",
  appId: "1:516631917755:web:842b4c92c60041dd5ca59e",
  measurementId: "G-4V46KRQZPB",
};

/** Of the local and the sandbox builds. */
const SANDBOX_CONFIG: FirebaseOptions = {
  apiKey: "AIzaSyALsii1P1nKENhgszj1tz8pRqCXct3eck0",
  authDomain: "ji-cloud-developer-sandbox.firebaseapp.com",
  databaseURL: "https://ji-cloud-developer-sandbox.firebaseio.com",
  projectId: "ji-cloud-developer-sandbox",
  storageBucket: "ji-cloud-developer-sandbox.appspot.com",
  messagingSenderId: "735837525944",
  appId: "1:735837525944:web:10e1fc18d5d10f04c3614d",
};

let app: FirebaseApp | undefined;
let db: Firestore | undefined;

/** _init: only the first call does something. After a failure behind initializeApp there is no second try. */
function init(): void {
  if (app !== undefined) return;
  const target = REMOTE_TARGET === "release" ? "release" : "sandbox";
  app = initializeApp(target === "release" ? RELEASE_CONFIG : SANDBOX_CONFIG);
  getAnalytics(app);
  db = getFirestore(app);
  console.log("firebase initialized! target:", target);
}

/** Lets the live thumbnails of this bundle listen to Firestore. Called once, by the bundle's start; it starts nothing. */
export function useFirebaseScreenshots(): void {
  setScreenshotSource((path, onDocument) => {
    init();
    if (db === undefined) throw new Error("Firestore did not start");
    // A refused or broken subscription is the library's to report: there is no error callback, as in firebase.js:59.
    onSnapshot(doc(db, ...path), (snapshot) => onDocument(snapshot.data()));
  });
}
