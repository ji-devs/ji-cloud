// The Say It player as the play shell takes it.
//
// Consumers: entries/module/say-it/play. Cases: player.test.tsx.
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { sayItBody, type RawData, type Step } from "../body";
import { createBase, type Base } from "./base";
import { decodeRaw } from "./raw-data";
import { SayItView } from "./view/view";

/** The font of common/stage.module.css. */
const FONTS = "'Frank Ruhl Libre - Bold'";

export const sayItPlay: PlayKind<RawData, null, Step, Base> = {
  kind: "SayIt",
  body: sayItBody,
  decodeRaw,
  extraFonts: () => FONTS,
  initFromRaw: createBase,
  View: SayItView,
};

/** The bundle's start. */
export function startSayItPlay(): Promise<void> {
  return startPlayer(sayItPlay);
}
