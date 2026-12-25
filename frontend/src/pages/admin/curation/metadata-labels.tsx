// The names of an asset's age ranges or affiliations in a line of a curation table
// (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs:260-314).
// Consumers: the JIG, playlist and resource tables. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";

export interface MetadataLabelsProps {
  ids: ReadonlySet<string>;
  /** The metadata; empty until it is loaded. */
  available: readonly { readonly id: string; readonly display_name: string }[];
}

export function MetadataLabels(props: MetadataLabelsProps): JSX.Element {
  // Legacy behavior: the order was that of a Rust HashSet, another one with each load; here it is the server's
  // (jig_curation/table/dom.rs:264, PB-Q-admin-curation-31).
  // Legacy behavior: "-" for an id that is not in the metadata, or not yet (jig_curation/table/dom.rs:293, PB-Q-admin-curation-32).
  const label = (id: string): string => props.available.find((entry) => entry.id === id)?.display_name ?? "-";
  return (
    <span style={{ display: "flex", "flex-wrap": "wrap", "column-gap": "16px" }}>
      <For each={[...props.ids]}>{(id) => <span>{label(id)}</span>}</For>
    </span>
  );
}
