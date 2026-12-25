// The activity: the areas, invisible until they are tapped, and what the tapped one says.
//
// Owns: entry/module/tapping-board/play/src/base/game/playing/dom.rs.
// Consumers: ../../base.tsx. Cases: playing.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { resizeInfo } from "../../../../../../../lib/stage";
import { OverlayContainer } from "../../../../../../../ui/overlay-container/overlay-container";
import { TraceBubble } from "../../../../../../systems/traces/bubble/bubble";
import { TracesShow } from "../../../../../../systems/traces/show/show";
import { createTracesShowState } from "../../../../../../systems/traces/show/state";
import type { Game } from "../state";
import { select } from "./actions";
import { createPlayState, shownBubble } from "./state";

export function Playing(props: { readonly game: Game }): JSX.Element {
  const state = createPlayState(untrack(() => props.game));
  const shown = createTracesShowState(
    state.traces.map(({ inner }) => inner),
    { kind: "hiddenSolidMap", lookup: state.currentSet },
    (index) => select(state, index),
  );
  return (
    <span>
      <TracesShow state={shown} />
      <OverlayContainer>
        {/* Legacy behavior: playing/dom.rs:29-46 (PB-Q-tapping-board-03): a resize makes the bubble of the last tapped area anew,
            so its audio plays again, also after it has ended. */}
        <Show when={resizeInfo()} keyed>
          {(_info) => (
            <For each={state.traces}>
              {(trace) => (
                <Show when={shownBubble(trace)} keyed>
                  {(bubble) => <TraceBubble state={bubble} />}
                </Show>
              )}
            </For>
          )}
        </Show>
      </OverlayContainer>
    </span>
  );
}
