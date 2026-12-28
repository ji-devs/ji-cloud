// "Manage languages", for admins: every shared alphabet, with Hide or Unhide.
//
// Owns: tracing-manage-languages of elements/src/module/tracing/edit/dialogs.ts. Consumers: overlay.tsx. Cases: overlay.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { TracingAlphabetId } from "../../../../../../contract/index";
import { routedOnSettled } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../../../ui/host";
import { STR_MANAGE_LANGUAGES } from "../../strings";
import styles from "./dialog.module.css";
import { LanguageDialog } from "./language-dialog";

const STR_NONE_YET = "No languages have been added yet.";
const STR_HIDDEN = "Hidden";
const STR_HIDE = "Hide";
const STR_UNHIDE = "Unhide";

export interface TracingManageLanguagesProps {
  readonly alphabets: readonly { readonly id: TracingAlphabetId; readonly name: string; readonly hidden: boolean }[];
  readonly error: string;
  readonly onHide: (id: TracingAlphabetId, isHidden: boolean) => void;
  readonly onClose: () => void;
}

export function TracingManageLanguages(props: TracingManageLanguagesProps): JSX.Element {
  const root = hostAttrs("TracingManageLanguages", styles["host"], () => undefined);
  let close: HTMLButtonElement | undefined;
  routedOnSettled(() => close?.focus());
  return (
    <span {...root}>
      <LanguageDialog title={STR_MANAGE_LANGUAGES} onClose={() => props.onClose()} closeRef={(element) => { close = element; }}>
        <Show when={props.alphabets.length === 0}>
          <div>{STR_NONE_YET}</div>
        </Show>
        <Show when={props.error !== ""}>
          <div class={styles["error"]} role="alert">
            {props.error}
          </div>
        </Show>
        <ul class={styles["list"]}>
          <For each={props.alphabets} keyed={false}>
            {(alphabet) => (
              <li class={styles["language"]}>
                <span>
                  {alphabet().name}
                  <Show when={alphabet().hidden}>
                    <span class={styles["hiddenTag"]}>{STR_HIDDEN}</span>
                  </Show>
                </span>
                <ButtonRect kind="outline" color="blue" host={{ onClick: () => props.onHide(alphabet().id, !alphabet().hidden) }}>
                  {alphabet().hidden ? STR_UNHIDE : STR_HIDE}
                </ButtonRect>
              </li>
            )}
          </For>
        </ul>
      </LanguageDialog>
    </span>
  );
}
