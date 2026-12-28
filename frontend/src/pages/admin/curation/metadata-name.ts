// The name of an age, affiliation or resource type. Consumers: metadata-labels, metadata-select, resource-type-link.
// Cases: curation.test.tsx.
export interface NamedEntry {
  readonly id: string;
  readonly display_name: string;
}

/** "-" for one that the server no longer has; nothing until the names are loaded. */
export function metadataName(available: readonly NamedEntry[], id: string): string {
  if (available.length === 0) return "";
  return available.find((entry) => entry.id === id)?.display_name ?? "-";
}
