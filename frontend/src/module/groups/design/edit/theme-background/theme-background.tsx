// The first step's sidebar: the themes with "Design from scratch", or the background dialog that opens in their place.
//
// Owns: components/src/module/_groups/design/edit/theme_background/dom.rs.
// Consumers: step 1 of every design kind and of Word Puzzles.
// Cases: theme-background.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../../lib/listen";
import { ButtonRect } from "../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../ui/fa-icon/fa-icon";
import { ModuleSidebarBody } from "../../../../shell/edit/components/module-sidebar-body";
import { Theme } from "../../../../systems/theme/theme";
import { openCustomBackground } from "./actions";
import { CustomBackground } from "./custom-background/custom-background";
import { STR_DESIGN_FROM_SCRATCH } from "./custom-background/state";
import type { ThemeBackgroundState } from "./state";

export interface ThemeBackgroundProps {
  /** Read once. */
  state: ThemeBackgroundState;
}

export function ThemeBackground(props: ThemeBackgroundProps): JSX.Element {
  const { state } = props;
  const themes = (): JSX.Element => (
    <Theme
      state={state.themeSelector}
      action={
        <ButtonRect kind="text" color="blue" testId="design.fromScratch" host={{ ref: onCapture("click", () => openCustomBackground(state)) }}>
          <FaIcon icon="fa-light fa-paint-brush" />
          {STR_DESIGN_FROM_SCRATCH}
        </ButtonRect>
      }
    />
  );
  return (
    <ModuleSidebarBody host={{ "data-slot": "body" }}>
      <Show when={state.customBackground.signal()} keyed fallback={themes()}>
        {(dialog) => <CustomBackground state={dialog} />}
      </Show>
    </ModuleSidebarBody>
  );
}
