// The box of an asset's "premium", saved at once (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs:155-161).
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { EditableAsset } from "../../../lib/editable-asset";
import { InputCheckbox } from "../../../ui/input-checkbox/input-checkbox";

export interface PremiumCheckboxProps {
  asset: EditableAsset;
  onToggle: () => void;
}

export function PremiumCheckbox(props: PremiumCheckboxProps): JSX.Element {
  // Legacy behavior: a toggle turns the stored value around, whatever the box shows
  // (jig_curation/table/dom.rs:158, PB-Q-admin-curation-30).
  const toggle = (): void => {
    props.asset.premium.update((premium) => !premium);
    props.onToggle();
  };
  return <InputCheckbox checked={props.asset.premium.signal()} onToggle={toggle} />;
}
