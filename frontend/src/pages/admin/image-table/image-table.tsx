// All images as a table to edit in place, one by one or many at once (admin/src/image_table/dom.rs). Consumer:
// pages/admin/router. Cases: image-table.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { openDialog } from "../../../lib/dialog";
import { onCapture } from "../../../lib/listen";
import { emitted, routedEffect, routedMemo, routedOnSettled } from "../../../lib/routed";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { InputSearch } from "../../../ui/input-search/input-search";
import { PageFailed } from "../../../ui/page-message/page-message";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { PageControls } from "../tables/page-controls";
import { goToPage, loadData, searchImages, toggleAll } from "./actions";
import { AdminTableImage } from "./admin-table-image";
import { ImageRow } from "./image-row";
import styles from "./image-table.module.css";
import { MassEditing } from "./mass-editing/mass-editing";
import { createImageTableState, type ImageTableState } from "./state";

const STR_SEARCH = "Search...";
const STR_MASS_EDIT = "Mass edit";

/** Elements of the table before its rows: the box, the search, "Mass edit" and the pages. Every other child is gray. */
const isEven = (row: number): boolean => row % 2 === 1;

function SelectAll(props: { state: ImageTableState }): JSX.Element {
  const { state } = props;
  let box: HTMLInputElement | undefined;
  routedEffect(
    () => ({ rows: state.images.signal().length, selected: state.selected.signal().size }),
    ({ rows, selected }) => {
      if (box === undefined) return;
      box.indeterminate = selected > 0 && selected < rows;
      box.checked = rows > 0 && selected === rows;
      box.disabled = rows === 0;
    },
  );
  return <input type="checkbox" data-slot="search" ref={[(element: HTMLInputElement) => { box = element; }, onCapture("change", () => toggleAll(state))]} />;
}

function MassEditingDialog(props: { state: ImageTableState }): JSX.Element {
  let dialog: HTMLDialogElement | undefined;
  routedOnSettled(() => {
    if (dialog === undefined) return;
    // Its controls stood in a shadow root of its own, drawn before it opened (image_table/dom.rs:265-267): Chrome gives the
    // focus to the first one, "Add to all"; Firefox and Safari do not look into a shadow root and give it to the dialog.
    if (navigator.vendor.startsWith("Google")) dialog.showModal();
    else openDialog(dialog, "showModal");
  });
  return (
    <dialog
      ref={(element) => {
        dialog = element;
        // Escape too closes it, but not while it saves.
        onCapture("cancel", (event) => { if (props.state.tasks.isRunning()) event.preventDefault(); })(element);
        onCapture("close", () => props.state.massEditing.set(false))(element);
      }}
      class={styles["dialog"]}>
      <MassEditing table={props.state} />
    </dialog>
  );
}

export function ImageTablePage(): JSX.Element {
  const state = createImageTableState();
  loadData(state);
  const isNextDisabled = routedMemo(() => {
    const total = state.totalPages.signal();
    const active = state.activePage.signal();
    return total === null || active + 1 >= total;
  });
  // Boxed: 0 pages have a select too; each set of massEditing is a dialog of its own.
  const pages = routedMemo(() => {
    const count = state.totalPages.signal();
    return count === null ? null : { count };
  });
  const massEditing = routedMemo(() => (state.massEditing.signal() ? { table: state } : null));
  return (
    <div>
      <AdminTableImage
        search={
          <>
            <SelectAll state={state} />
            <InputSearch placeholder={STR_SEARCH} onSearch={({ query }) => searchImages(state, query)} host={{ "data-slot": "search" }} />
          </>
        }
        controls={
          <>
            <ButtonRect color="blue" disabled={state.selected.signal().size === 0} host={{ "data-slot": "controls", ref: onCapture("click", () => state.massEditing.set(true)) }}>
              {STR_MASS_EDIT}
            </ButtonRect>
            <PageControls
              activePage={state.activePage.signal()}
              pages={emitted(pages) ?? undefined}
              isNextDisabled={emitted(isNextDisabled) ?? false}
              onGoToPrevious={() => goToPage(state, Math.max(state.activePage.get() - 1, 0))}
              onGoToNext={() => goToPage(state, state.activePage.get() + 1)}
              onGoToPage={(page) => goToPage(state, page)}
            />
          </>
        }
      >
        <Show when={state.isFailed.signal()}><PageFailed onRetry={() => loadData(state)} /></Show>
        <For each={state.images.signal()}>{(image, at) => <ImageRow image={image} state={state} isEven={isEven(at())} />}</For>
        <Show when={emitted(massEditing)} keyed>{({ table }) => <MassEditingDialog state={table} />}</Show>
      </AdminTableImage>
      <WindowLoaderBlock visible={state.loader.isLoading()} />
    </div>
  );
}
