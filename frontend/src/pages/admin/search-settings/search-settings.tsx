// The search settings: translating the text of activities, its languages and its budget
// (frontend/apps/crates/entry/admin/src/search_settings/dom.rs).
//
// Consumers: pages/admin/router. Cases: search-settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { emitted, routedMemo } from "../../../lib/routed";
import { ModalConfirm } from "../../../ui/modal-confirm/modal-confirm";
import { load, resetCharsUsed } from "./actions";
import styles from "./search-settings.module.css";
import { SettingsForm } from "./settings-form";
import { createSearchSettingsState } from "./state";

const STR_TITLE = "Search settings";
const STR_LOADING = "Loading…";
const STR_CONFIRM_RESET_TITLE = "Reset characters used?";
const STR_CONFIRM_RESET_CONTENT =
  "The count of characters sent to Google Translate goes back to zero, so the full character budget can be spent again.";
const STR_CONFIRM_RESET = "Reset";
const STR_CANCEL = "Cancel";

export function SearchSettingsPage(): JSX.Element {
  const state = createSearchSettingsState();
  load(state);
  // Boxed. Legacy behavior: every answer of the server makes the whole form again (search_settings/dom.rs:73,
  // PB-Q-admin-curation-59).
  const form = routedMemo<{ readonly isLoaded: boolean }>(() => ({ isLoaded: state.loaded.signal() !== null }));
  return (
    <div data-component="SearchSettingsPage">
      <div class={styles["main"]}>
        <h1 class={styles["title"]}>{STR_TITLE}</h1>
        <Show when={state.loadError.signal() !== null}>
          <p class={[styles["text"], styles["error"]]}>{state.loadError.signal()}</p>
        </Show>
        <Show when={emitted(form)} keyed>
          {({ isLoaded }) =>
            isLoaded ? (
              <SettingsForm state={state} />
            ) : (
              // Legacy behavior: it stays below the message of a failed load. visible_signal hides it with a class of the
              // document, which does not reach into a shadow root (search_settings/dom.rs:67-70, PB-Q-admin-curation-65).
              <p class={styles["text"]}>{STR_LOADING}</p>
            )
          }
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
    </div>
  );
}
