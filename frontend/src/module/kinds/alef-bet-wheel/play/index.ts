// The Alef-Bet Wheel player as the play shell takes it.
//
// Consumers: entries/module/alef-bet-wheel/play. Cases: index.test.ts.
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { alefBetWheelBody, type Mode, type RawData, type Step } from "../body";
import { AlefBetWheelView } from "./base/base";
import { createBase, type Base } from "./base/state";
import { decodeRaw } from "./raw-data";

/** The fonts of stage.module.css. */
const FONTS = "'FredokaOne-regular', 'Assistant-SemiBold'";

export const alefBetWheelPlay: PlayKind<RawData, Mode, Step, Base> = {
  kind: "AlefBetWheel",
  body: alefBetWheelBody,
  decodeRaw,
  extraFonts: () => FONTS,
  initFromRaw: (args) => createBase(args),
  View: AlefBetWheelView,
};

/** The bundle's start. */
export function startAlefBetWheelPlay(): Promise<void> {
  return startPlayer(alefBetWheelPlay);
}
