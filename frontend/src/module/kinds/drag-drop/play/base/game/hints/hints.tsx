// The first moments of a game with hints: the places to drop shine through a shade, and nothing can be dragged yet.
//
// Owns: entry/module/drag-drop/play/src/base/game/hints/dom.rs.
// Consumers: ../../base.tsx. Cases: hints.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { emitted, routedEffect, routedMemo, routedOnCleanup } from "../../../../../../../lib/routed";
import { finish } from "../../../../../../groups/design/play/kind/base/game/hints/actions";
import type { HintsState } from "../../../../../../groups/design/play/kind/base/game/hints/state";
import { checkStickersShown } from "../../../../../../systems/stickers/embed/shown-host";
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

  // Legacy behavior: hints/dom.rs:12-46 (PB-Q-drag-drop-23): the highlight and its time start with the play, so they take
  // half a second of it. The time runs on when the phase changes again.
  const isPlaying = routedMemo(() => base.playPhase.signal() === "Playing");
  routedEffect(
    () => isPlaying(),
    (playing) => {
      if (playing) timer ??= setTimeout(() => finish(state), HINT_TIME);
    },
  );

  // Legacy behavior: hints/dom.rs:12-46 (PB-Q-shared-board-508): a sticker that cannot be shown is one crash of the whole view,
  // so no sticker and no highlight appears. The time of the hints runs all the same, and the play then crashes too.
  const canShow = routedMemo(() => {
    checkStickersShown(base.items.map((item) => item.sticker));
    return true;
  });

  return (
    <Show when={emitted(canShow)}>
      <StickersRaw stickers={base.items.map((item) => item.sticker)} themeId={base.themeId} embedTags={PLAYER_EMBED_TAGS} />
      <Show when={emitted(isPlaying) === true}>
        <TracesShow state={createTracesShowState(base.targetAreas.map((area) => area.trace), { kind: "cutout" })} />
      </Show>
    </Show>
  );
}
