// The background dialog: a tab that searches backgrounds, with "Fill color" that opens the colour picker beside it, and a
// tab that searches overlays, with a button that removes the overlay.
//
// Owns: components/src/module/_groups/design/edit/theme_background/custom_background/dom.rs.
// Consumers: ../theme-background.tsx.
// Cases: ../theme-background.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { ColorSelect } from "../../../../../../ui/color-select/color-select";
import { FaButton } from "../../../../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { OverlayContent } from "../../../../../../ui/overlay-content/overlay-content";
import { OverlayHandle } from "../../../../../../ui/overlay/overlay-handle";
import { ModuleSidebarAdvancedModal } from "../../../../../shell/edit/components/module-sidebar-advanced-modal";
import { ThemeBackgroundColor } from "../../../../../shell/edit/components/theme-background-color";
import { ImageSearch } from "../../../../../systems/image-search/image-search";
import { StepTabs } from "../../kind/base/sidebar/step-tabs";
import { openTab, removeOverlay } from "./actions";
import { STR_DESIGN_FROM_SCRATCH, STR_FILL_COLOR, type CustomBackgroundState, type CustomBackgroundTabKind } from "./state";

const TAB_KINDS: readonly CustomBackgroundTabKind[] = ["background-image", "overlay"];

export interface CustomBackgroundProps {
  /** Read once. */
  state: CustomBackgroundState;
}

export function CustomBackground(props: CustomBackgroundProps): JSX.Element {
  const { state } = props;
  return (
    <ModuleSidebarAdvancedModal
      header={STR_DESIGN_FROM_SCRATCH}
      tabbed
      host={{ "data-testid": "design.backgroundModal" }}
      close={<FaButton icon="fa-light fa-xmark" testId="design.backgroundModalClose" host={{ "data-slot": "close", ref: onCapture("click", () => state.onClose()) }} />}
    >
      <StepTabs tab={state.tab} tabKind={state.tabKind} kinds={TAB_KINDS} sizeable={false} onOpenTab={(kind) => openTab(state, kind)}>
        {(tab) => (
          <ImageSearch
            state={tab.images}
            action={() => (tab.kind === "background-image" ? <FillColor state={state} /> : <RemoveOverlay state={state} />)}
          />
        )}
      </StepTabs>
    </ModuleSidebarAdvancedModal>
  );
}

function FillColor(props: CustomBackgroundProps): JSX.Element {
  const { colors, colorsOpen } = props.state;
  let target: HTMLElement | undefined;
  return (
    <span
      ref={(element) => {
        target = element;
      }}
    >
      <ButtonRect kind="text" color="blue" testId="design.fillColor" host={{ ref: onCapture("click", () => colorsOpen.set(!colorsOpen.get())) }}>
        <FaIcon icon="fa-light fa-fill-drip" />
        {STR_FILL_COLOR}
      </ButtonRect>
      <OverlayHandle>
        <OverlayContent target={() => target} contentAnchor="rt" marginX={10}>
          <Show when={colorsOpen.signal()}>
            <ThemeBackgroundColor
              host={{ "data-testid": "design.colorPicker" }}
              onClose={() => colorsOpen.set(false)}
              close={<FaButton icon="fa-light fa-xmark" testId="design.colorClose" host={{ "data-slot": "close", ref: onCapture("click", () => colorsOpen.set(false)) }} />}
              main={<ColorSelect state={colors} host={{ "data-slot": "main" }} />}
            />
          </Show>
        </OverlayContent>
      </OverlayHandle>
    </span>
  );
}

function RemoveOverlay(props: CustomBackgroundProps): JSX.Element {
  const { state } = props;
  return (
    <ButtonRect kind="text" color="blue" testId="design.removeOverlay" host={{ style: { "min-width": "30px" }, ref: onCapture("click", () => removeOverlay(state)) }}>
      <FaIcon icon="fa-light fa-trash-can" />
    </ButtonRect>
  );
}
