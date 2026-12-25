// The box of an asset's "requires signature" (frontend/apps/crates/entry/admin/src/jig_curation/{table,details}/dom.rs).
// Consumers: the JIG and playlist tables and details. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Mutable } from "../../../lib/mutable";
import { InputCheckbox } from "../../../ui/input-checkbox/input-checkbox";

const STR_REQUIRES_SIGNATURE = "Requires signature";

export interface SignatureCheckboxProps {
  value: Mutable<boolean>;
  /** After the change. */
  onToggle?: (() => void) | undefined;
}

export function SignatureCheckbox(props: SignatureCheckboxProps): JSX.Element {
  // Legacy behavior: a toggle turns the stored value around, whatever the box shows
  // (jig_curation/table/dom.rs:150, PB-Q-admin-curation-30).
  const toggle = (): void => {
    props.value.update((value) => !value);
    props.onToggle?.();
  };
  return <InputCheckbox checked={props.value.signal()} onToggle={toggle} host={{ title: STR_REQUIRES_SIGNATURE }} />;
}
