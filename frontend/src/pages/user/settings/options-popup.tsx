// The popup to choose age groups, subjects or affiliations (settings/dom/options_popup.rs, its card:
// elements/src/entry/user/profile/options-popup.ts).
//
// Consumers: settings. Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { DialogOverlay } from "../../../ui/dialog-overlay/dialog-overlay";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { InputCheckbox } from "../../../ui/input-checkbox/input-checkbox";
import { saveProfile } from "./actions";
import styles from "./options-popup.module.css";
import { optionsOf } from "./options";
import type { ActivePopup, SettingsState } from "./state";

const STR_DONE = "Done";
const TEXTS: Readonly<Record<ActivePopup, { readonly header: string; readonly subheader: string }>> = {
  affiliations: { header: "Affiliation", subheader: "What type of content do you want to access?" },
  subjects: { header: "Relevant Subjects", subheader: "Which subjects are you interested in?" },
  ageRanges: { header: "Relevant Age Group", subheader: "Which age group are you interested in?" },
};

export interface OptionsPopupProps {
  readonly state: SettingsState;
  /** Read once. */
  readonly kind: ActivePopup;
}

/**
 * Every toggle saves.
 * Legacy behavior: the X saves once more, which Done and a click beside the popup do not (options_popup.rs:46-61,
 * PB-Q-user-account-27).
 */
export function OptionsPopup(props: OptionsPopupProps): JSX.Element {
  const { state, kind } = props;
  const chosen = state.user[kind];
  const close = (): void => state.activePopup.set(null);
  const toggle = (id: string): void => {
    chosen.update((ids) => {
      const at = ids.indexOf(id);
      return at === -1 ? [...ids, id] : ids.filter((_id, index) => index !== at);
    });
    saveProfile(state);
  };
  return (
    <DialogOverlay open autoClose={false} onClose={close} host={{ "data-slot": "popup" }}>
      <span class={styles["host"]} data-component="UserProfileOptionsPopup">
        <FaButton
          icon="fa-light fa-xmark"
          testId="settings.closeOptions"
          host={{
            class: styles["close"],
            ref: onCapture("click", () => {
              close();
              saveProfile(state);
            }),
          }}
        />
        <h2 class={styles["header"]}>{TEXTS[kind].header}</h2>
        <div class={styles["divider"]} />
        <div class={styles["options"]}>
          <h4 class={styles["subheader"]}>{TEXTS[kind].subheader}</h4>
          <For each={optionsOf(state.metadata.signal(), kind)}>
            {(option) => <InputCheckbox label={option.name} checked={chosen.signal().includes(option.id)} onToggle={() => toggle(option.id)} />}
          </For>
        </div>
        <div class={styles["divider"]} />
        <div class={styles["actions"]}>
          <ButtonRect color="blue" host={{ ref: onCapture("click", close) }}>
            {STR_DONE}
          </ButtonRect>
        </div>
      </span>
    </DialogOverlay>
  );
}
