// The box of an asset's "premium", saved at once (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs:155-161).
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { EditableAsset } from "../../../lib/editable-asset";
import { InputCheckbox } from "../../../ui/input-checkbox/input-checkbox";

export interface PremiumCheckboxProps {
  asset: EditableAsset;
  onToggle: (isPremium: boolean) => void;
}

export function PremiumCheckbox(props: PremiumCheckboxProps): JSX.Element {
  return <InputCheckbox checked={props.asset.premium.signal()} onToggle={({ value }) => props.onToggle(value)} />;
}
