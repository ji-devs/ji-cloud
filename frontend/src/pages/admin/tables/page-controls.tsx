// Previous, the choice of a page, and Next, above the users and schools tables
// (frontend/apps/crates/entry/admin/src/users/table/dom.rs:95-155, schools/table/dom.rs:88-150).
//
// Consumers: users-table, school-table. Cases: ../users/users.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { InputSelect } from "../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../ui/input-select-option/input-select-option";
import { TablePagination } from "./pagination";

const STR_PREVIOUS = "Previous";
const STR_NEXT = "Next";

export interface PageControlsProps {
  /** Counted from 0. */
  activePage: number;
  /** undefined until it is known. A new object makes the list of pages anew. */
  pages: { readonly count: number } | undefined;
  isNextDisabled: boolean;
  onGoToPrevious: () => void;
  onGoToNext: () => void;
  onGoToPage: (page: number) => void;
}

export function PageControls(props: PageControlsProps): JSX.Element {
  return (
    <TablePagination
      back={<FaButton icon="fa-solid fa-chevron-left" disabled={props.activePage === 0} host={{ title: STR_PREVIOUS, ref: onCapture("click", () => props.onGoToPrevious()) }} />}
      next={<FaButton icon="fa-solid fa-chevron-right" disabled={props.isNextDisabled} host={{ title: STR_NEXT, ref: onCapture("click", () => props.onGoToNext()) }} />}
    >
      <Show when={props.pages} keyed>
        {(pages) => (
          <InputSelect value={String((props.activePage + 1) >>> 0)} host={{ style: { width: "150px" } }}>
            <For each={Array.from({ length: pages.count }, (_, page) => page)}>
              {(page) => (
                <InputSelectOption
                  selected={page === props.activePage}
                  onSelected={({ selected }) => {
                    if (selected) props.onGoToPage(page);
                  }}
                >
                  {String(page + 1)}
                </InputSelectOption>
              )}
            </For>
          </InputSelect>
        )}
      </Show>
    </TablePagination>
  );
}
