// The Shoresh Wheel player as the play shell takes it.
//
// Consumers: entries/module/shoresh-wheel/play. Cases: index.test.ts.
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { shoreshWheelBody, type Mode, type RawData, type Step } from "../body";
import { ShoreshWheelView } from "./base/base";
import { createBase, type Base } from "./base/state";
import { decodeRaw } from "./raw-data";

/** The fonts of the wheel's stage. */
const FONTS = "'FredokaOne-regular', 'Assistant-SemiBold'";

export const shoreshWheelPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "ShoreshWheel",
  body: shoreshWheelBody,
  decodeRaw,
  extraFonts: () => FONTS,
  initFromRaw: (args) => createBase(args),
  View: ShoreshWheelView,
};

/** The bundle's start. */
export function startShoreshWheelPlay(): Promise<void> {
  return startPlayer(shoreshWheelPlay);
}
