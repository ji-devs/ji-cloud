// The first page of the JIG settings (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/settings/dom/main.rs).
// Consumer: jig-settings.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../../../../lib/listen";
import { InputSwitch } from "../../../../../../../ui/input-switch/input-switch";
import { InputSwitchDirection } from "../../../../../../../ui/input-switch-direction/input-switch-direction";
import { JigPreviewSettings, jigPreviewLabelClass } from "./jig-preview-settings";
import { JigSettingsButton } from "./jig-settings-button";
import { JigSettingsPopup } from "./jig-settings-popup";
import { settingsNavigation } from "./settings-navigation";
import { updateJigSettings, type JigSettings } from "./state";

const STR_SCORING = "Scoring & Assessment";

export interface JigSettingsMainProps {
  /** Read once. */
  readonly settings: JigSettings;
}

export function JigSettingsMain(props: JigSettingsMainProps): JSX.Element {
  const { settings } = props;
  const { jig, activePopup } = settings;
  return (
    <JigSettingsPopup
      host={{ "data-slot": "overlay" }}
      close={settingsNavigation(settings).close()}
      creator={
        <>
          <JigSettingsButton kind="background" host={{ "data-slot": "creator", ref: onCapture("click", () => activePopup.set({ kind: "Background" })) }} />
          <JigSettingsButton
            kind="feedback"
            host={{ "data-slot": "creator", ref: onCapture("click", () => activePopup.set({ kind: "Feedback", tab: "Positive" })) }}
          />
        </>
      }
      preview={
        <JigPreviewSettings host={{ "data-slot": "preview" }}>
          <InputSwitchDirection
            direction={jig.direction.signal()}
            onDirection={({ direction }) => {
              jig.direction.set(direction);
              updateJigSettings(settings);
            }}
          />
          {/* The switch was no control the label could activate: only the switch itself toggles. */}
          <label class={jigPreviewLabelClass} for="">
            <InputSwitch
              enabled={jig.scoring.signal()}
              onToggle={({ value }) => {
                jig.scoring.set(value);
                updateJigSettings(settings);
              }}
            />
            {STR_SCORING}
          </label>
        </JigPreviewSettings>
      }
    />
  );
}
