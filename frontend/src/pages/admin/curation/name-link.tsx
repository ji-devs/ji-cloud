// An asset's name, which opens its details (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs:138-144).
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { EditableAsset } from "../../../lib/editable-asset";
import { onCapture } from "../../../lib/listen";
import { navigateTo } from "./actions";
import type { CurationState } from "./state";

export interface NameLinkProps<A extends EditableAsset, O extends string> {
  state: CurationState<A, O>;
  asset: A;
}

export function NameLink<A extends EditableAsset, O extends string>(props: NameLinkProps<A, O>): JSX.Element {
  return <a ref={onCapture("click", () => navigateTo(props.state, props.asset.id))}>{props.asset.displayName.signal()}</a>;
}
