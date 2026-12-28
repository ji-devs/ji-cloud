// Shows and hides a hotspot (entry/module/legacy/play/src/base/activities/_common/hotspot/actions.rs).
// Consumers: activities/soundboard, hotspot.tsx. Cases: hotspot.test.tsx.
import { rustNumberDisplay } from "../../../../../../../contract/index";
import { easeInOutCubic } from "../../../animation";
import type { Hotspot } from "./state";

export function fadeOut({ fade }: Hotspot): void {
  fade.animateTo(1);
}

export function jumpIn({ fade }: Hotspot): void {
  fade.jumpTo(0);
}

/** The CSS opacity; tracked. */
export function opacity({ fade }: Hotspot): string {
  return rustNumberDisplay(1 - easeInOutCubic(fade.signal()));
}
