// The background dialog: the image search for backgrounds, with "Fill color" that opens the colour picker beside it.
//
// Owns: components/src/module/_groups/cards/edit/sidebar/step_2/custom_background/dom.rs.
// Consumers: ../step-2.tsx.
// Cases: ../../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../../../../lib/listen";
import { ButtonRect } from "../../../../../../../ui/button-rect/button-rect";
import { ColorSelect } from "../../../../../../../ui/color-select/color-select";
import { FaButton } from "../../../../../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../../../../../ui/fa-icon/fa-icon";
import { OverlayContent } from "../../../../../../../ui/overlay-content/overlay-content";
import { OverlayHandle } from "../../../../../../../ui/overlay/overlay-handle";
import { ModuleSidebarAdvancedModal } from "../../../../../../shell/edit/components/module-sidebar-advanced-modal";
import { ThemeBackgroundColor } from "../../../../../../shell/edit/components/theme-background-color";
import { ImageSearch } from "../../../../../../systems/image-search/image-search";
import type { CardsRawData } from "../../../state";
import { STR_FILL_COLOR, type CustomBackgroundState } from "./state";

export const STR_CHANGE_BACKGROUND = "Change background";

export interface CustomBackgroundProps<RawData extends CardsRawData, Extra> {
  /** Read once. */
  state: CustomBackgroundState<RawData, Extra>;
}

export function CustomBackground<RawData extends CardsRawData, Extra>(props: CustomBackgroundProps<RawData, Extra>): JSX.Element {
  const { state } = props;
  return (
    <ModuleSidebarAdvancedModal
      header={STR_CHANGE_BACKGROUND}
      tabbed={false}
      close={<FaButton icon="fa-light fa-xmark" host={{ "data-slot": "close", ref: onCapture("click", () => state.onClose()) }} />}
    >
      <ImageSearch state={state.images} action={() => <FillColor state={state} />} />
    </ModuleSidebarAdvancedModal>
  );
}

function FillColor<RawData extends CardsRawData, Extra>(props: CustomBackgroundProps<RawData, Extra>): JSX.Element {
  const { colors, colorsOpen } = props.state;
  let target: HTMLElement | undefined;
  return (
    <span
      ref={(element) => {
        target = element;
      }}
    >
      <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => colorsOpen.set(!colorsOpen.get())) }}>
        <FaIcon icon="fa-light fa-fill-drip" />
        {STR_FILL_COLOR}
      </ButtonRect>
      <OverlayHandle>
        <OverlayContent target={() => target} contentAnchor="rt" marginX={10}>
          <Show when={colorsOpen.signal()}>
            <ThemeBackgroundColor
              onClose={() => colorsOpen.set(false)}
              close={<FaButton icon="fa-light fa-xmark" host={{ "data-slot": "close", ref: onCapture("click", () => colorsOpen.set(false)) }} />}
              main={<ColorSelect state={colors} host={{ "data-slot": "main" }} />}
            />
          </Show>
        </OverlayContent>
      </OverlayHandle>
    </span>
  );
}
