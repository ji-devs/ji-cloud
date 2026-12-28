// Whether another page holds the player, so that the player can ask it to close.
//
// Consumers: done-dialog, login-dialog, sidebar/state. The landing asks lib/iframe isInIframe instead, which compares with the parent
// (frontend/apps/crates/utils/src/js_wrappers.rs:28-32, iframe.rs:86-91). Cases: jig-player.test.tsx.
import { unwrapJi } from "../../../../lib/crash";

export function isInFrame(): boolean {
  return window !== unwrapJi(window.top);
}
