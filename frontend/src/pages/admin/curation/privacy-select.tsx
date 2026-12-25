// The privacy of an asset, saved at once (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs:217-243).
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { PrivacyLevel } from "../../../contract/index";
import { unwrapJi } from "../../../lib/crash";
import type { EditableAsset } from "../../../lib/editable-asset";
import { onCapture } from "../../../lib/listen";
import { routedEffect } from "../../../lib/routed";

/** The levels with their names in title case. */
const STR_LEVELS: Readonly<Record<PrivacyLevel, string>> = { public: "Public", unlisted: "Unlisted", private: "Private" };

export interface PrivacySelectProps {
  asset: EditableAsset;
  levels: readonly PrivacyLevel[];
  onChange: () => void;
}

export function PrivacySelect(props: PrivacySelectProps): JSX.Element {
  let select: HTMLSelectElement | undefined;
  // Legacy behavior: a private JIG, playlist or course has no option here, so its select is empty
  // (jig_curation/table/dom.rs:220-232, PB-Q-admin-curation-22).
  routedEffect(
    () => STR_LEVELS[props.asset.privacyLevel.signal()],
    (name) => {
      if (select !== undefined) select.value = name;
    },
  );
  const change = (element: HTMLSelectElement): void => {
    props.asset.privacyLevel.set(unwrapJi(props.levels.find((level) => STR_LEVELS[level] === element.value)));
    props.onChange();
  };
  const attach = (element: HTMLSelectElement): void => {
    select = element;
    onCapture("change", () => change(element))(element);
  };
  return (
    <label>
      <select ref={attach}>
        <For each={props.levels}>{(level) => <option>{STR_LEVELS[level]}</option>}</For>
      </select>
    </label>
  );
}
