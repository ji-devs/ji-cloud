// "Back to JIG settings" and the X of the settings pages
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/settings/dom/{main,background,feedback}.rs).
// Consumers: jig-settings-main.tsx, jig-settings-background.tsx, jig-settings-feedback.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../../../../lib/listen";
import { ButtonIcon } from "../../../../../../../ui/button-icon/button-icon";
import { ButtonRect } from "../../../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../../../ui/fa-icon/fa-icon";
import type { JigSettings } from "./state";

const STR_BACK_TO_SETTINGS = "Back to JIG settings";

/** The slot "back" and the slot "close" of a settings page; a page without a way back passes no `back`. */
export function settingsNavigation(settings: JigSettings): { readonly back: () => JSX.Element; readonly close: () => JSX.Element } {
  return {
    back: () => (
      <ButtonRect kind="text" color="blue" host={{ "data-slot": "back", ref: onCapture("click", () => settings.activePopup.set({ kind: "Main" })) }}>
        <FaIcon icon="fa-light fa-chevron-left" />
        {STR_BACK_TO_SETTINGS}
      </ButtonRect>
    ),
    close: () => <ButtonIcon icon="x" host={{ "data-slot": "close", ref: onCapture("click", () => settings.activePopup.set(null)) }} />,
  };
}
