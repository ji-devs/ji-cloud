// Previous, the page select and Next of a curation table
// (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs:56-114).
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { Repeat, Show } from "solid-js";
import type { EditableAsset } from "../../../lib/editable-asset";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { InputSelect } from "../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../ui/input-select-option/input-select-option";
import { lessOne } from "../tables/less-one";
import { TablePagination } from "../tables/pagination";
import { goToPage } from "./actions";
import type { CurationState } from "./state";

const STR_PREVIOUS = "Previous";
const STR_NEXT = "Next";

export interface PageControlsProps<A extends EditableAsset, O extends string> {
  state: CurationState<A, O>;
  /** The JIG table's own element, table-pagination-jig. */
  isJigTable?: boolean | undefined;
  /** Without one the select has the width of its text. */
  selectWidth?: string | undefined;
}

export function PageControls<A extends EditableAsset, O extends string>(props: PageControlsProps<A, O>): JSX.Element {
  const activePage = (): number => props.state.activePage.signal();
  // Legacy behavior: with no result the local build crashes, and in the others Next stays enabled; a page past the last
  // is not corrected (jig_curation/table/dom.rs:73-85, PB-Q-admin-curation-18, PB-Q-admin-curation-19).
  const isLast = routedMemo(() => {
    const total = props.state.totalPages.signal();
    const active = activePage();
    return total === null || active === lessOne(total);
  });
  // Boxed, as 0 pages have a select too, an empty one.
  const pages = routedMemo<{ readonly count: number } | null>(() => {
    const count = props.state.totalPages.signal();
    return count === null ? null : { count };
  });
  const back = (): JSX.Element => (
    <FaButton
      icon="fa-solid fa-chevron-left"
      disabled={activePage() === 0}
      host={{ title: STR_PREVIOUS, ref: onCapture("click", () => goToPage(props.state, lessOne(props.state.activePage.get()))) }}
    />
  );
  const next = (): JSX.Element => (
    <FaButton
      icon="fa-solid fa-chevron-right"
      disabled={emitted(isLast) ?? false}
      host={{ title: STR_NEXT, ref: onCapture("click", () => goToPage(props.state, props.state.activePage.get() + 1)) }}
    />
  );
  const select = (): JSX.Element => (
    <Show when={emitted(pages)} keyed>
      {({ count }) => (
        <InputSelect value={String(activePage() + 1)} host={{ style: { width: props.selectWidth } }}>
          <Repeat count={count}>
            {(page) => (
              <InputSelectOption
                selected={page === activePage()}
                onSelected={({ selected }) => {
                  if (selected) goToPage(props.state, page);
                }}
              >
                {String(page + 1)}
              </InputSelectOption>
            )}
          </Repeat>
        </InputSelect>
      )}
    </Show>
  );
  // Legacy behavior: the playlist, resource and course tables name an element that does not exist, so they have no
  // "Page" text and both buttons stand in front of the select (playlist_curation/table/dom.rs:33, PB-Q-admin-curation-20).
  return (
    <Show
      when={props.isJigTable === true}
      fallback={
        <span>
          {back()}
          {next()}
          {select()}
        </span>
      }
    >
      <TablePagination back={back()} next={next()}>
        {select()}
      </TablePagination>
    </Show>
  );
}
