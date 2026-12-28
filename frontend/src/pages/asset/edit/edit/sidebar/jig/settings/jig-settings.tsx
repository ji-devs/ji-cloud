// The gear of the sidebar header and the settings popup it opens
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/settings/dom/mod.rs). Consumer: ../../header/header.tsx.
// Cases: settings.test.ts.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../../../../lib/listen";
import { Show } from "solid-js";
import { AnchoredOverlay } from "../../../../../../../ui/anchored-overlay/anchored-overlay";
import { FaButton } from "../../../../../../../ui/fa-button/fa-button";
import { JigSettingsBackground } from "./jig-settings-background";
import { JigSettingsFeedback } from "./jig-settings-feedback";
import { JigSettingsMain } from "./jig-settings-main";
import styles from "./jig-settings.module.css";
import { toggleSettingsPopup, type JigSettings as JigSettingsState } from "./state";

export interface JigSettingsProps {
  /** Read once. */
  readonly settings: JigSettingsState;
}

export function JigSettings(props: JigSettingsProps): JSX.Element {
  const { settings } = props;
  const { activePopup } = settings;
  return (
    <AnchoredOverlay
      host={{ "data-slot": "settings" }}
      overlayClass={styles["overlay"]}
      positionX="right-out"
      positionY="top-in"
      styled
      open={activePopup.signal() !== null}
      onClose={() => activePopup.set(null)}
      anchor={
        <FaButton
          icon="fa-solid fa-gear"
          host={{ "data-slot": "anchor", style: { color: "#ffffff" }, ref: onCapture("click", () => toggleSettingsPopup(settings)) }}
        />
      }
      overlay={
        <Show when={activePopup.signal()} keyed>
          {(popup) => {
            switch (popup.kind) {
              case "Main":
                return <JigSettingsMain settings={settings} />;
              case "Background":
                return <JigSettingsBackground settings={settings} />;
              case "Feedback":
                return <JigSettingsFeedback settings={settings} tab={popup.tab} />;
            }
          }}
        </Show>
      }
    />
  );
}
