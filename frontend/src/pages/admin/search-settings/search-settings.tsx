// The search settings: translating the text of activities, its languages and its budget
// (frontend/apps/crates/entry/admin/src/search_settings/dom.rs).
//
// Consumers: pages/admin/router. Cases: search-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { ModalConfirm } from "../../../ui/modal-confirm/modal-confirm";
import { askBeforeLosing } from "../unsaved";
import { hasChanges, load, resetCharsUsed } from "./actions";
import styles from "./search-settings.module.css";
import { SettingsForm } from "./settings-form";
import { createSearchSettingsState } from "./state";

const STR_TITLE = "Search settings";
const STR_LOADING = "Loading…";
const STR_CONFIRM_RESET_TITLE = "Reset characters used?";
const STR_CONFIRM_RESET_CONTENT =
  "The count of characters sent to Google Translate goes back to zero, so the full character budget can be spent again.";
const STR_CONFIRM_RESET = "Reset";
const STR_CONFIRM_ENABLE_TITLE = "Turn on translation?";
const STR_CONFIRM_ENABLE_CONTENT =
  "Once you save, the text of published activities is sent to Google Translate. This costs money, up to the character budget.";
const STR_CONFIRM_ENABLE = "Turn on";
const STR_CANCEL = "Cancel";

export function SearchSettingsPage(): JSX.Element {
  const state = createSearchSettingsState();
  load(state);
  askBeforeLosing(() => hasChanges(state));
  return (
    <div data-component="SearchSettingsPage">
      <div class={styles["main"]}>
        <h1 class={styles["title"]}>{STR_TITLE}</h1>
        <Show when={state.loadError.signal() !== null}>
          <p class={[styles["text"], styles["error"]]}>{state.loadError.signal()}</p>
        </Show>
        <Show
          when={state.loaded.signal() !== null}
          fallback={
            <Show when={state.loadError.signal() === null}>
              <p class={styles["text"]}>{STR_LOADING}</p>
            </Show>
          }
        >
          <SettingsForm state={state} />
        </Show>
      </div>
      <Show when={state.confirmReset.signal()}>
        <ModalConfirm
          dangerous
          title={STR_CONFIRM_RESET_TITLE}
          content={STR_CONFIRM_RESET_CONTENT}
          cancelText={STR_CANCEL}
          confirmText={STR_CONFIRM_RESET}
          onCancel={() => state.confirmReset.set(false)}
          onConfirm={() => {
            state.confirmReset.set(false);
            resetCharsUsed(state);
          }}
        />
      </Show>
      <Show when={state.confirmEnable.signal()}>
        <ModalConfirm
          title={STR_CONFIRM_ENABLE_TITLE}
          content={STR_CONFIRM_ENABLE_CONTENT}
          cancelText={STR_CANCEL}
          confirmText={STR_CONFIRM_ENABLE}
          onCancel={() => {
            state.confirmEnable.set(false);
            state.enabled.set(false);
          }}
          onConfirm={() => state.confirmEnable.set(false)}
        />
      </Show>
    </div>
  );
}
