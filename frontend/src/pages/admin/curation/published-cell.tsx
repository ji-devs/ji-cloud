// The day an asset was last published, empty when it never was
// (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs:247-254).
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import type { EditableAsset } from "../../../lib/editable-asset";
import { chronoDay } from "../day";

export interface PublishedCellProps {
  asset: EditableAsset;
}

export function PublishedCell(props: PublishedCellProps): JSX.Element {
  const day = (): string => {
    const published = props.asset.publishedAt.signal();
    return published === null ? "" : chronoDay(published);
  };
  return <span>{day()}</span>;
}
