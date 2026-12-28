// The Cover player's view: the backgrounds and the stickers, and the module's audio, after which the player moves on.
//
// Owns: entry/module/cover/play/src/base/dom.rs. Consumers: ../index.ts (the kind's View).
// Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { CoverPlaySettings } from "../../../../../contract/index";
import { audioMixer, audioPathLib } from "../../../../../lib/audio";
import { stickerLink } from "../../../../../lib/module-body/design";
import { routedEffect } from "../../../../../lib/routed";
import { clickSticker, type Base } from "../../../../groups/design/play/kind/base/state-cover-poster";
import { setPlayPhase } from "../../../../shell/play/entry/state";
import { BackgroundsRaw } from "../../../../systems/backgrounds/backgrounds";
import { PLAYER_EMBED_TAGS } from "../../../../systems/stickers/embed/tags";
import { StickersRaw } from "../../../../systems/stickers/stickers-raw";
import styles from "./base.module.css";

export function CoverView(props: { readonly base: Base<CoverPlaySettings> }): JSX.Element {
  const base = untrack(() => props.base);

  const onAudioEnded = (): void => {
    base.audioSlot.set(undefined);
    // Differs from poster: cover/play/src/base/dom.rs:26: a cover whose choice was never made (Auto) moves on too.
    // Not from a menu, though: it waits for the student to pick.
    const isMenu = base.stickers.some((sticker) => stickerLink(sticker) !== undefined);
    const { next } = base.playSettings;
    if (next === "AfterAudio" || (next === "Auto" && !isMenu)) setPlayPhase(base.playPhase, { Ending: "Next" });
  };
  // A page that is being photographed never gets to Playing, so the audio is not heard there.
  routedEffect(
    () => base.playPhase.signal(),
    (phase) => {
      if (phase === "Playing") base.audioSlot.set(base.audio === null ? undefined : audioMixer.playOnEnded(audioPathLib(base.audio), false, onAudioEnded));
    },
  );

  return (
    <span class={styles["contents"]} data-slot="main">
      <BackgroundsRaw backgrounds={base.backgrounds} themeId={base.themeId} />
      <StickersRaw stickers={base.stickers} themeId={base.themeId} embedTags={PLAYER_EMBED_TAGS} onStickerClick={(sticker) => clickSticker(base, sticker)} />
    </span>
  );
}
