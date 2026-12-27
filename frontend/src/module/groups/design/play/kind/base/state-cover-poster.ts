// The player state of Cover and Poster: a board with an audio, and what happens when it has played.
//
// Owns: entry/module/{cover,poster}/play/src/base/state.rs.
// Consumers: module/kinds/{cover,poster}/play. Cases: state.test.ts.
import type { AfterLink, Audio, StickerLink } from "../../../../../../contract/index";
import { unwrapJi } from "../../../../../../lib/crash";
import { postToJigPlayer } from "../../../../../../lib/iframe";
import { createAudioSlot, type AudioSlot } from "../../../../../shell/play/audio-slot";
import type { InitFromRawArgs } from "../../../../../shell/play/entry/state";
import type { DesignRawData } from "../../../raw-data";
import { createBase as createBoardBase, type Base as BoardBase } from "./state";

/** `PlaySettings` is the kind's own type. */
export interface CoverPosterRawData<PlaySettings> {
  content: (NonNullable<DesignRawData["content"]> & { audio: Audio | null; play_settings: PlaySettings }) | null;
}

export interface Base<PlaySettings> extends BoardBase {
  readonly audio: Audio | null;
  /** audio_handle. */
  readonly audioSlot: AudioSlot;
  readonly playSettings: PlaySettings;
}

/** The student clicked a link on the page. A page that says nothing about it takes the student back afterwards. */
export function followLink({ playSettings }: Base<{ after_link?: AfterLink }>, to: StickerLink): void {
  postToJigPlayer({ FollowLink: { to, returns: playSettings.after_link !== "CarryOn" } });
}

/** Base::new. */
export function createBase<PlaySettings>(args: InitFromRawArgs<CoverPosterRawData<PlaySettings>>): Base<PlaySettings> {
  const { audio, play_settings: playSettings } = unwrapJi(args.raw.content);
  return { ...createBoardBase(args), audio, audioSlot: createAudioSlot(), playSettings };
}
