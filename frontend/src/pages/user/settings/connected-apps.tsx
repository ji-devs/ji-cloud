// The settings' section about AI apps that have access to the account, such as Claude.
//
// Consumers: settings. Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { ConnectedApp } from "../../../contract/index";
import { handleCrash } from "../../../lib/crash";
import { yearMonthDay } from "../../../lib/date-formatters";
import { onCapture } from "../../../lib/listen";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { confirm } from "../../../ui/confirm/confirm";
import { removeApp } from "./actions";
import styles from "./connected-apps.module.css";
import type { SettingsState } from "./state";

const STR_NOTE = "These apps can make JIGs for you, and change your drafts.";
const STR_COMPUTER = "On your computer";
const STR_USED = "last used ";
const STR_REMOVE = "Remove";
const STR_REMOVE_LABEL = (name: string): string => `Remove ${name}`;
const STR_REMOVE_TITLE = (name: string): string => `Remove ${name}?`;
const STR_REMOVE_MESSAGE = "It can’t use your account any more. The JIGs it made stay.";

export function ConnectedApps(props: { readonly state: SettingsState }): JSX.Element {
  const { state } = props;
  const ask = async (app: ConnectedApp): Promise<void> => {
    if (await confirm({ title: STR_REMOVE_TITLE(app.name), message: STR_REMOVE_MESSAGE, confirmText: STR_REMOVE })) removeApp(state, app);
  };
  return (
    <>
      <p class={styles["note"]}>{STR_NOTE}</p>
      <ul class={styles["list"]}>
        <For each={state.apps.signal()}>
          {(app) => (
            <li class={styles["app"]} data-testid="settings.connectedApp">
              <div>
                <div class={styles["name"]}>{app.name}</div>
                <div class={styles["details"]}>{`${app.site ?? STR_COMPUTER}, ${STR_USED}${yearMonthDay(app.lastUsedAt)}`}</div>
              </div>
              <ButtonRect kind="outline" color="blue" size="regular" host={{ "aria-label": STR_REMOVE_LABEL(app.name), ref: onCapture("click", () => void ask(app).then(undefined, handleCrash)) }}>
                {STR_REMOVE}
              </ButtonRect>
            </li>
          )}
        </For>
      </ul>
    </>
  );
}
