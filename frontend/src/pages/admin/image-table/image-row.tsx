// One image of the table: tick, picture, name, description, premium, and its lists (the row of admin/src/image_table/dom.rs).
// Consumer: image-table.tsx. Cases: image-table.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { getAffiliations, getAgeRanges, getCategoryLabelLookup, getImageStyles, getImageTags } from "../../../lib/metadata";
import type { Mutable } from "../../../lib/mutable";
import { routedEffect } from "../../../lib/routed";
import { ImgJi } from "../../../ui/img-ji/img-ji";
import { InputCheckbox } from "../../../ui/input-checkbox/input-checkbox";
import { TableLine } from "../tables/table-line";
import { changeDescription, changePremium, toggleRow } from "./actions";
import { AsyncLabel } from "./async-label";
import type { EditableImage } from "./editable-image";
import styles from "./image-row.module.css";
import type { ImageTableState } from "./state";

export interface ImageRowProps {
  /** Read once, with the state. */
  image: EditableImage;
  state: ImageTableState;
  isEven: boolean;
}

export function ImageRow(props: ImageRowProps): JSX.Element {
  const { image, state } = props;
  let description: HTMLTextAreaElement | undefined;
  // The text inside the element, not its value: what the admin typed stays.
  routedEffect(() => ({ text: image.description.signal() }), ({ text }) => { if (description !== undefined) description.defaultValue = text; }, { defer: true });
  const attach = (element: HTMLTextAreaElement): void => {
    description = element;
    element.defaultValue = image.description.get();
    onCapture("change", () => changeDescription(state, image, element.value))(element);
  };
  const labels = <T extends string | number>(ids: Mutable<ReadonlySet<T>>, nameOf: (id: T) => Promise<string | undefined>): JSX.Element => (
    <span class={styles["cell"]}>
      <For each={[...ids.signal()]}>{(id) => <AsyncLabel load={() => nameOf(id)} />}</For>
    </span>
  );
  return (
    <TableLine even={props.isEven}>
      <span class={styles["cell"]}>
        <InputCheckbox checked={state.selected.signal().has(image.id)} host={{ ref: onCapture("click", (event) => toggleRow(state, image.id, event.shiftKey)) }} />
      </span>
      <div class={styles["imageCell"]}>
        <ImgJi size="thumb" lib="global" id={image.id} kind={image.kind.signal()} host={{ class: styles["image"] }} />
      </div>
      {/* A plain link: a new page load (image_table/dom.rs:192-198). */}
      <a class={styles["cell"]} href={`/admin/image-meta/${image.id}/false`}>{image.name.signal()}</a>
      <textarea ref={attach} class={[styles["cell"], styles["description"]]} />
      <span class={styles["cell"]}>
        <InputCheckbox checked={image.isPremium.signal()} onToggle={({ value }) => changePremium(state, image, value)} />
      </span>
      {labels(image.styles, async (id) => (await getImageStyles()).find((each) => each.id === id)?.display_name)}
      {labels(image.tags, async (id) => (await getImageTags()).find(({ index }) => index === id)?.display_name)}
      {labels(image.ageRanges, async (id) => (await getAgeRanges()).find((each) => each.id === id)?.display_name)}
      {labels(image.affiliations, async (id) => (await getAffiliations()).find((each) => each.id === id)?.display_name)}
      {labels(image.categories, async (id) => (await getCategoryLabelLookup()).get(id))}
    </TableLine>
  );
}
