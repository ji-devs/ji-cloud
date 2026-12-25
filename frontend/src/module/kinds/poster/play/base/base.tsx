// The Talking Poster player's view: the board, and the audio that plays once the poster is played.
//
// Owns: entry/module/poster/play/src/base/dom.rs. Consumers: ../index.ts (the kind's View).
// Cases: base.test.tsx.
//
// Differs from cover: entry/module/cover/play/src/base/dom.rs:26: a poster goes on after its audio only when it is set to.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { PosterPlaySettings } from "../../../../../contract/index";
import { audioMixer, audioPathLib } from "../../../../../lib/audio";
import { routedEffect } from "../../../../../lib/routed";
import type { Base as CoverPosterBase } from "../../../../groups/design/play/kind/base/state-cover-poster";
import { setPlayPhase } from "../../../../shell/play/entry/state";
import { BackgroundsRaw } from "../../../../systems/backgrounds/backgrounds";
import { PLAYER_EMBED_TAGS } from "../../../../systems/stickers/embed/tags";
import { StickersRaw } from "../../../../systems/stickers/stickers-raw";
import styles from "./base.module.css";

export type Base = CoverPosterBase<PosterPlaySettings>;

function playAudio(base: Base): void {
  const { audio, audioSlot, playSettings, playPhase } = base;
  const onEnded = (): void => {
    audioSlot.set(undefined);
    if (playSettings.next === "AfterAudio") setPlayPhase(playPhase, { Ending: "Next" });
  };
  audioSlot.set(audio === null ? undefined : audioMixer.playOnEnded(audioPathLib(audio), false, onEnded));
}

export function PosterView(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  // Legacy behavior: play/src/base/dom.rs:17 (PB-Q-poster-02): in the editor's preview the play stays before this phase, so the
  // audio is never heard there.
  routedEffect(
    () => base.playPhase.signal(),
    (phase) => {
      if (phase === "Playing") playAudio(base);
    },
  );
  return (
    <span class={styles["contents"]} data-slot="main">
      <BackgroundsRaw backgrounds={base.backgrounds} themeId={base.themeId} />
      <StickersRaw stickers={base.stickers} themeId={base.themeId} embedTags={PLAYER_EMBED_TAGS} />
    </span>
  );
}
