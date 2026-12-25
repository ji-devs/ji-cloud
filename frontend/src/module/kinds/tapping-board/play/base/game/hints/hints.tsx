// The first moments of an activity with hints: the areas shine through a shade, and none of them can be tapped yet.
//
// Owns: entry/module/tapping-board/play/src/base/game/hints/dom.rs.
// Consumers: ../../base.tsx. Cases: hints.test.tsx.
//
// Legacy behavior: hints/dom.rs:10-13 (PB-Q-tapping-board-04): the time runs from the moment the view is there, also behind the
// play button and the instructions, so students mostly miss the highlight.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { routedOnCleanup } from "../../../../../../../lib/routed";
import { finish } from "../../../../../../groups/design/play/kind/base/game/hints/actions";
import type { HintsState } from "../../../../../../groups/design/play/kind/base/game/hints/state";
import { TracesShow } from "../../../../../../systems/traces/show/show";
import { createTracesShowState } from "../../../../../../systems/traces/show/state";
import { HINT_TIME } from "../../../../config";
import type { Game } from "../state";

export function Hints(props: { readonly state: HintsState<Game> }): JSX.Element {
  const state = untrack(() => props.state);
  const timer = setTimeout(() => finish(state), HINT_TIME);
  routedOnCleanup(() => clearTimeout(timer));
  return (
    <span>
      <TracesShow state={createTracesShowState(state.game.base.traces, { kind: "cutout" })} />
    </span>
  );
}
