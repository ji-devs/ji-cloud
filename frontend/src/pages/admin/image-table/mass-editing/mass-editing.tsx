// The mass edit dialog: add or remove, the styles, tags, ages and streams to tick, "Cancel" and "Apply"
// (admin/src/image_table/mass_editing/dom.rs). Consumer: ../image-table.tsx. Cases: ../image-table.test.tsx,
// The categories column was commented out in the old source and is not here.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { getAffiliations, getAgeRanges, getImageStyles, getImageTags } from "../../../../lib/metadata";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { InputCheckbox } from "../../../../ui/input-checkbox/input-checkbox";
import type { EditableImage } from "../editable-image";
import type { ImageTableState } from "../state";
import { saveChanges } from "./actions";
import styles from "./mass-editing.module.css";
import { countSelected, createMassEditingState, type MassEditingState } from "./state";

const STR_TITLE = ["Editing ", " images."] as const;
const STR_ADD = "Add to all";
const STR_REMOVE = "Remove from all";
const STR_STYLE = "Style";
const STR_TAGS = "Tags";
const STR_AGES = "Ages";
const STR_AFFILIATIONS = "Affiliations";
const STR_CANCEL = "Cancel";
const STR_APPLY = "Apply";
const STR_SAVING = "Saving…";

interface Entry<T> {
  readonly id: T;
  readonly name: string;
}

interface EntryListProps<T> {
  /** All read once. */
  table: ImageTableState;
  ticked: Mutable<ReadonlySet<T>>;
  listOf: (image: EditableImage) => Mutable<ReadonlySet<T>>;
  load: () => Promise<Entry<T>[]>;
}

/** One column: empty until the lists of the page are there. */
function EntryList<T extends string | number>(props: EntryListProps<T>): JSX.Element {
  const { table, ticked, listOf, load } = props;
  const countOf = countSelected(table, listOf);
  const entries = createMutable<readonly Entry<T>[]>([]);
  void load().then((loaded) => entries.set(loaded));
  const tick = (id: T, isTicked: boolean): void => {
    ticked.update((before) => {
      const after = new Set(before);
      if (isTicked) after.add(id);
      else after.delete(id);
      return after;
    });
  };
  return (
    <td class={styles["cell"]}>
      <div class={styles["checkboxList"]}>
        <For each={entries.signal()}>
          {({ id, name }) => (
            <InputCheckbox
              checked={ticked.signal().has(id)}
              onToggle={({ value }) => tick(id, value)}
              labelSlot={
                <span data-slot="label">
                  {name}
                  <span class={styles["selectedCount"]}>{countOf(id)}</span>
                </span>
              }
            />
          )}
        </For>
      </div>
    </td>
  );
}

function Mode(props: { state: MassEditingState; mode: "add" | "remove"; label: string }): JSX.Element {
  const { state, mode, label } = props;
  return (
    <label>
      <input type="radio" name="mode" checked={state.mode.signal() === mode} ref={onCapture("input", () => state.mode.set(mode))} />
      {label}
    </label>
  );
}

const named = <T,>(items: readonly { id: T; display_name: string }[]): Entry<T>[] => items.map(({ id, display_name }) => ({ id, name: display_name }));

export function MassEditing(props: { table: ImageTableState }): JSX.Element {
  const { table } = props;
  const state = createMassEditingState(table);
  const hasTicks = (): boolean => [state.styles, state.tags, state.ageRanges, state.affiliations].some((ids) => ids.signal().size > 0);
  // The rows are the table's own, as in image_table/mass_editing/dom.rs: written inside the table's markup, the parser would put a group of rows around them.
  const Titles = (): JSX.Element => (
    <tr>
      <For each={[STR_STYLE, STR_TAGS, STR_AGES, STR_AFFILIATIONS]}>{(title) => <th class={styles["cell"]}>{title}</th>}</For>
    </tr>
  );
  const Lists = (): JSX.Element => (
    <tr>
      <EntryList table={table} ticked={state.styles} listOf={(image) => image.styles} load={async () => named(await getImageStyles())} />
      <EntryList table={table} ticked={state.tags} listOf={(image) => image.tags} load={async () => (await getImageTags()).map(({ index, display_name }) => ({ id: index, name: display_name }))} />
      <EntryList table={table} ticked={state.ageRanges} listOf={(image) => image.ageRanges} load={async () => named(await getAgeRanges())} />
      <EntryList table={table} ticked={state.affiliations} listOf={(image) => image.affiliations} load={async () => named(await getAffiliations())} />
    </tr>
  );
  return (
    <div>
      <div class={styles["main"]}>
        <h2 class={styles["title"]}>{STR_TITLE[0]}{table.selected.signal().size}{STR_TITLE[1]}</h2>
        <div class={styles["addRemove"]}>
          <Mode state={state} mode="add" label={STR_ADD} />
          <Mode state={state} mode="remove" label={STR_REMOVE} />
        </div>
        <table class={styles["table"]}>
          <Titles />
          <Lists />
        </table>
        <div class={styles["actions"]}>
          <ButtonRect color="blue" kind="text" disabled={state.isSaving.signal()} host={{ ref: onCapture("click", () => table.massEditing.set(false)) }}>{STR_CANCEL}</ButtonRect>
          <ButtonRect color="blue" kind="filled" disabled={state.isSaving.signal() || !hasTicks()} host={{ ref: onCapture("click", () => saveChanges(state)) }}>{state.isSaving.signal() ? STR_SAVING : STR_APPLY}</ButtonRect>
        </div>
      </div>
    </div>
  );
}
