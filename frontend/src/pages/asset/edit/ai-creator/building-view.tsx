// The card of a running build, with its state (render, frontend/apps/crates/entry/asset/edit/src/ai_creator/building.rs:238-287).
// Consumer: ../edit/ai-panel/ai-panel.tsx. Cases: building.test.tsx.
import type { JSX } from "@solidjs/web";
import { routedOnCleanup, routedOnSettled } from "../../../../lib/routed";
import { BuildCard } from "./build-card";
import { advanceUntilDone, buildSteps, buildText, kicker, openBuilding, progress, savedNote, type BuildingState } from "./building";

const STR_BUILDING = "Building your JIG…";
const STR_STOPPED = "Building stopped";

/** The server's code of a build that can only start again. */
const GAVE_UP = "gave_up";

/** `state` is read once. */
export function BuildingView(props: { readonly state: BuildingState }): JSX.Element {
  const { state } = props;
  routedOnSettled(() => void openBuilding(state));
  routedOnCleanup(() => {
    state.hasLeft = true;
  });
  const status = () => state.status.signal();
  const error = () => status()?.error ?? null;
  return (
    <BuildCard
      kicker={kicker(state.summary)}
      heading={error() === null ? STR_BUILDING : STR_STOPPED}
      text={buildText(state.summary, status())}
      progress={progress(status())}
      steps={buildSteps(state.summary, status())}
      latest={status()?.latest ?? []}
      error={error() !== null}
      note={savedNote(status())}
      busy={state.busy.signal()}
      canRetry={error()?.code !== GAVE_UP}
      onFinishRest={() => void advanceUntilDone(state)}
      onStartAgain={() => state.event.set("start-again")}
    />
  );
}
