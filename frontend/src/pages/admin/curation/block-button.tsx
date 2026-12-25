// The eye that shows whether an asset is blocked and switches it
// (frontend/apps/crates/entry/admin/src/jig_curation/{table,details}/dom.rs).
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { EditableAsset } from "../../../lib/editable-asset";
import { onCapture } from "../../../lib/listen";
import { FaButton } from "../../../ui/fa-button/fa-button";

const STR_BLOCKED = "Blocked";
const STR_VISIBLE = "Visible";

export interface BlockButtonProps {
  asset: EditableAsset;
  /** After the switch. */
  onToggle?: (() => void) | undefined;
}

export function BlockButton(props: BlockButtonProps): JSX.Element {
  const isBlocked = (): boolean => props.asset.blocked.signal();
  const toggle = (): void => {
    props.asset.blocked.update((blocked) => !blocked);
    props.onToggle?.();
  };
  return (
    <FaButton
      icon={isBlocked() ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"}
      host={{ style: { color: isBlocked() ? "red" : "green" }, title: isBlocked() ? STR_BLOCKED : STR_VISIBLE, ref: onCapture("click", toggle) }}
    />
  );
}
