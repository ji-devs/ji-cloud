// The player state of Cover and Poster: a board with an audio, and what happens when it has played.
//
// Owns: entry/module/{cover,poster}/play/src/base/state.rs.
// Consumers: module/kinds/{cover,poster}/play. Cases: state.test.ts.
import type { AfterLink, Audio } from "../../../../../../contract/index";
import { audioMixer, audioPathLib } from "../../../../../../lib/audio";
import { unwrapJi } from "../../../../../../lib/crash";
import { postToJigPlayer } from "../../../../../../lib/iframe";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { ClickedSticker } from "../../../../../systems/stickers/render-options";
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
  /** The sticker whose sound is playing. */
  readonly speaking: Mutable<ClickedSticker | null>;
}

/** A click on a sticker with a link or a sound: it says its sound, and then follows its link. */
export function clickSticker(base: Base<{ after_link?: AfterLink }>, sticker: ClickedSticker): void {
  const { audioSlot, speaking } = base;
  const { link, audio } = sticker;
  const follow = (): void => {
    speaking.set(null);
    audioSlot.set(undefined);
    // A page that says nothing about it takes the student back afterwards.
    if (link !== undefined) postToJigPlayer({ FollowLink: { to: link, returns: base.playSettings.after_link !== "CarryOn" } });
  };
  // A second click doesn't wait for the end of the sound.
  const isImpatient = link !== undefined && speaking.get() === sticker;
  if (audio === undefined || isImpatient) {
    follow();
    return;
  }
  // It takes the place of any other sound of the page. One that can't be played must not hold the student up.
  speaking.set(sticker);
  audioSlot.set(audioMixer.playOnEnded(audioPathLib(audio), false, follow, true));
}

/** Base::new. */
export function createBase<PlaySettings>(args: InitFromRawArgs<CoverPosterRawData<PlaySettings>>): Base<PlaySettings> {
  const { audio, play_settings: playSettings } = unwrapJi(args.raw.content);
  return { ...createBoardBase(args), audio, audioSlot: createAudioSlot(), playSettings, speaking: createMutable<ClickedSticker | null>(null) };
}
