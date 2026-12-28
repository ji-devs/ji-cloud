// The name of one style, tag, age, stream or category in a cell: "-" until the lists of the page are there, and for an id they do
// not have (styles_label and its siblings, admin/src/image_table/dom.rs). Consumer: image-row.tsx.
import type { JSX } from "@solidjs/web";
import { createMutable } from "../../../lib/mutable";

const STR_UNKNOWN = "-";

export interface AsyncLabelProps {
  /** Read once; undefined: unknown. */
  load: () => Promise<string | undefined>;
}

export function AsyncLabel(props: AsyncLabelProps): JSX.Element {
  const label = createMutable(STR_UNKNOWN);
  void props.load().then((text) => label.set(text ?? STR_UNKNOWN));
  return <span>{label.signal()}</span>;
}
