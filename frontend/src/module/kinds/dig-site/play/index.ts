// The Dig Site player as the play shell takes it.
//
// Consumers: entries/module/dig-site/play. Cases: player.test.tsx.
import type { PlayKind } from "../../../shell/play/entry/state";
import { startPlayer } from "../../../shell/play/kind/start";
import { digSiteBody, type RawData, type Step } from "../body";
import { createBase, type Base } from "./base";
import { decodeRaw } from "./raw-data";
import { DigSiteView } from "./view/view";

export const digSitePlay: PlayKind<RawData, null, Step, Base> = {
  kind: "DigSite",
  body: digSiteBody,
  decodeRaw,
  initFromRaw: createBase,
  View: DigSiteView,
};

/** The bundle's start. */
export function startDigSitePlay(): Promise<void> {
  return startPlayer(digSitePlay);
}
