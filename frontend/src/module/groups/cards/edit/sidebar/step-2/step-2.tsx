// The design step's sidebar: the themes with "Change background", or the background dialog that opens in their place.
//
// Owns: components/src/module/_groups/cards/edit/sidebar/step_2/dom.rs.
// Consumers: ../sidebar.tsx.
// Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { ModuleSidebarBody } from "../../../../../shell/edit/components/module-sidebar-body";
import { Theme } from "../../../../../systems/theme/theme";
import type { CardsRawData } from "../../state";
import { CustomBackground, STR_CHANGE_BACKGROUND } from "./custom-background/custom-background";
import { openCustomBackground, type Step2State } from "./state";

export interface Step2Props<RawData extends CardsRawData, Extra> {
  /** Read once. */
  state: Step2State<RawData, Extra>;
}

export function Step2<RawData extends CardsRawData, Extra>(props: Step2Props<RawData, Extra>): JSX.Element {
  const { state } = props;
  state.base.canContinue.setNeq(true);
  const themes = (): JSX.Element => (
    <Theme
      state={state.themeSelector}
      optionType="cards"
      action={
        <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => openCustomBackground(state)) }}>
          <FaIcon icon="fa-light fa-paint-brush" />
          {STR_CHANGE_BACKGROUND}
        </ButtonRect>
      }
    />
  );
  return (
    <ModuleSidebarBody>
      <Show when={state.customBackground.signal()} keyed fallback={themes()}>
        {(background) => <CustomBackground state={background} />}
      </Show>
    </ModuleSidebarBody>
  );
}
