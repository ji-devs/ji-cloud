// The box of an asset's "requires signature" (frontend/apps/crates/entry/admin/src/jig_curation/{table,details}/dom.rs).
// Consumers: the JIG and playlist tables and details. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Mutable } from "../../../lib/mutable";
import { InputCheckbox } from "../../../ui/input-checkbox/input-checkbox";

const STR_REQUIRES_SIGNATURE = "Requires signature";

export interface SignatureCheckboxProps {
  value: Mutable<boolean>;
  onToggle: (isRequired: boolean) => void;
}

export function SignatureCheckbox(props: SignatureCheckboxProps): JSX.Element {
  return <InputCheckbox checked={props.value.signal()} onToggle={({ value }) => props.onToggle(value)} host={{ title: STR_REQUIRES_SIGNATURE }} />;
}
