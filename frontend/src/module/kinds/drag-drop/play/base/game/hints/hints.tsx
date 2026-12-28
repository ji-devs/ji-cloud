// The first moments of a game with hints: the places to drop shine through a shade, and nothing can be dragged yet.
//
// Owns: entry/module/drag-drop/play/src/base/game/hints/dom.rs.
// Consumers: ../../base.tsx. Cases: hints.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { onWindowCapture } from "../../../../../../../lib/listen";
import { emitted, routedEffect, routedMemo, routedOnCleanup } from "../../../../../../../lib/routed";
import { finish } from "../../../../../../groups/design/play/kind/base/game/hints/actions";
import type { HintsState } from "../../../../../../groups/design/play/kind/base/game/hints/state";
import { PLAYER_EMBED_TAGS } from "../../../../../../systems/stickers/embed/tags";
import { StickersRaw } from "../../../../../../systems/stickers/stickers-raw";
import { createTracesShowState } from "../../../../../../systems/traces/show/state";
import { TracesShow } from "../../../../../../systems/traces/show/show";
import { HINT_TIME } from "../../../../config";
import type { Game } from "../state";

export function Hints(props: { readonly state: HintsState<Game> }): JSX.Element {
  const state = untrack(() => props.state);
  const { base } = state.game;
  let timer: ReturnType<typeof setTimeout> | undefined;
  routedOnCleanup(() => clearTimeout(timer));

  // The highlight comes after the instructions. Its time runs on when the phase changes again.
  const isPlaying = routedMemo(() => base.playPhase.signal() === "Playing");
  routedEffect(
    () => isPlaying(),
    (playing) => {
      if (playing) timer ??= setTimeout(() => finish(state), HINT_TIME);
    },
  );

  onWindowCapture("pointerdown", () => {
    if (base.playPhase.get() === "Playing") finish(state);
  });

  return (
    <>
      <StickersRaw stickers={base.items.map((item) => item.sticker)} themeId={base.themeId} embedTags={PLAYER_EMBED_TAGS} />
      <Show when={emitted(isPlaying) === true}>
        <TracesShow state={createTracesShowState(base.targetAreas.map((area) => area.trace), { kind: "cutout" })} />
      </Show>
    </>
  );
}
