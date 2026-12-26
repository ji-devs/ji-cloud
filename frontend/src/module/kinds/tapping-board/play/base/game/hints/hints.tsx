// The first moments of an activity with hints: the areas shine through a shade, and none of them can be tapped yet.
//
// Owns: entry/module/tapping-board/play/src/base/game/hints/dom.rs.
// Consumers: ../../base.tsx. Cases: hints.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { routedEffect } from "../../../../../../../lib/routed";
import { isScreenshotUrl } from "../../../../../../../lib/screenshot";
import { finish } from "../../../../../../groups/design/play/kind/base/game/hints/actions";
import type { HintsState } from "../../../../../../groups/design/play/kind/base/game/hints/state";
import { TracesShow } from "../../../../../../systems/traces/show/show";
import { createTracesShowState } from "../../../../../../systems/traces/show/state";
import { HINT_TIME } from "../../../../config";
import type { Game } from "../state";

export function Hints(props: { readonly state: HintsState<Game> }): JSX.Element {
  const state = untrack(() => props.state);
  // From the moment the student can play. A page that is being photographed never starts, and needs no hint.
  routedEffect(
    () => state.game.base.playPhase.signal() === "Playing" || isScreenshotUrl(),
    (hasStarted) => {
      if (!hasStarted) return undefined;
      const timer = setTimeout(() => finish(state), isScreenshotUrl() ? 0 : HINT_TIME);
      return () => clearTimeout(timer);
    },
  );
  return (
    <span>
      <TracesShow state={createTracesShowState(state.game.base.traces, { kind: "cutout" })} />
    </span>
  );
}
