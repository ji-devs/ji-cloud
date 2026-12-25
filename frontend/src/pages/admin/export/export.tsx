// The page that exports the users, JIGs or playlists (frontend/apps/crates/entry/admin/src/export/dom.rs).
//
// Consumers: pages/admin/router. Cases: export.test.tsx.
//
// Legacy behavior: the page has no heading (export/dom.rs:22-55, PB-Q-admin-curation-44).
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { emitted, routedMemo } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { ChoiceSelect } from "./choice-select";
import styles from "./export.module.css";
import { assetsExportUrl, createExportState, type ExportType } from "./state";
import { UsersExport } from "./users-export";

const STR_DATA = "Data to export";
const STR_EXPORT = "Export";
const STR_TYPES: readonly (readonly [ExportType, string])[] = [
  ["Users", "Users"],
  ["Jigs", "JIGs"],
  ["Playlists", "Playlists"],
];

export function ExportPage(): JSX.Element {
  const state = createExportState();
  // Boxed: every choice, also of the same type, makes the controls again.
  const shown = routedMemo<{ readonly type: ExportType | null }>(() => ({ type: state.exportType.signal() }));
  // Legacy behavior: a space for no choice, so the select shows nothing (export/dom.rs:30, PB-Q-admin-curation-45).
  return (
    <div data-component="ExportPage">
      <div class={styles["main"]}>
        <ChoiceSelect label={STR_DATA} options={STR_TYPES} value={state.exportType} none=" " />
        <Show when={emitted(shown)} keyed>
          {({ type }) => {
            if (type === null) return undefined;
            if (type === "Users") return <UsersExport state={state} />;
            return (
              <ButtonRect kind="filled" color="blue" href={assetsExportUrl(type)}>
                {STR_EXPORT}
              </ButtonRect>
            );
          }}
        </Show>
      </div>
    </div>
  );
}
