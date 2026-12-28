// Live screenshot updates (frontend/apps/crates/components/src/firebase and its js/firebase.js).
//
// Owns: one listener per module thumbnail on the Firestore document the screenshot job writes, and its removal.
// External contract: the document path screenshot/<asset id>/modules/<module id>, written by the screenshot cloud
// function. The Firebase library is lib/firebase-sdk.ts, which the bundles with live thumbnails give to
// setScreenshotSource when they start. Without it no update arrives, so a bundle that shows cards but no live thumbnail
// does not carry the library.
// Consumers: ui/module-thumbnail. Cases: firebase.test.ts.
import type { AssetId, ModuleId } from "../contract/index";
import { assetIdUuid } from "./asset-id";
import { isDebugLog, REMOTE_TARGET } from "./env";

/** Calls `onDocument` with the document's data now and on every change (onSnapshot); undefined when it does not exist. */
export type ScreenshotSource = (path: readonly [string, string, string, string], onDocument: (data: unknown) => void) => void;

let source: ScreenshotSource | undefined;

/** Supplies the Firestore subscription. */
export function setScreenshotSource(next: ScreenshotSource | undefined): void {
  source = next;
}

/** listen_for_screenshot_updates: `onUpdate` runs for every snapshot with data, until the returned function is called. */
export function listenForScreenshotUpdates(assetId: AssetId, moduleId: ModuleId, onUpdate: () => void): () => void {
  let active = true;
  source?.(["screenshot", assetIdUuid(assetId), "modules", moduleId], (data) => {
    if (data !== null && data !== undefined && active) onUpdate();
  });
  // Legacy behavior: the Firestore subscription itself stays open; only its callback is silenced
  // (frontend/apps/crates/components/js/firebase.js:59-67, PB-Q-_shared-chrome-19).
  return () => {
    active = false;
    if (isDebugLog(REMOTE_TARGET)) console.info("listener dropped!");
  };
}
