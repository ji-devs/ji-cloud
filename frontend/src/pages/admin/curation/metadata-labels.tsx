// The names of an asset's age ranges or affiliations in a line of a curation table
// (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs:260-314).
// Consumers: the JIG, playlist and resource tables. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { metadataName, type NamedEntry } from "./metadata-name";

export interface MetadataLabelsProps {
  ids: ReadonlySet<string>;
  /** The metadata; empty until it is loaded. */
  available: readonly NamedEntry[];
}

export function MetadataLabels(props: MetadataLabelsProps): JSX.Element {
  return (
    <span style={{ display: "flex", "flex-wrap": "wrap", "column-gap": "16px" }}>
      <For each={[...props.ids]}>{(id) => <span>{metadataName(props.available, id)}</span>}</For>
    </span>
  );
}
