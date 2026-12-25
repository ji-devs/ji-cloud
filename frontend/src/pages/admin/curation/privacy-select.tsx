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

const LEVELS: readonly PrivacyLevel[] = ["public", "unlisted", "private"];

export interface PrivacySelectProps {
  asset: EditableAsset;
  onChange: (level: PrivacyLevel) => void;
}

export function PrivacySelect(props: PrivacySelectProps): JSX.Element {
  let select: HTMLSelectElement | undefined;
  routedEffect(
    () => STR_LEVELS[props.asset.privacyLevel.signal()],
    (name) => {
      if (select !== undefined) select.value = name;
    },
  );
  const change = (element: HTMLSelectElement): void => {
    props.onChange(unwrapJi(LEVELS.find((level) => STR_LEVELS[level] === element.value)));
  };
  const attach = (element: HTMLSelectElement): void => {
    select = element;
    onCapture("change", () => change(element))(element);
  };
  return (
    <label>
      <select ref={attach}>
        <For each={LEVELS}>{(level) => <option>{STR_LEVELS[level]}</option>}</For>
      </select>
    </label>
  );
}
