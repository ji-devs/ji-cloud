// The table of the schools with the search, the filter, the pages and the import of names.
//
// Consumers: schools. Cases: ../schools.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { AdminSchool } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { createMutable } from "../../../../lib/mutable";
import { emitted, routedMemo } from "../../../../lib/routed";
import { InputCheckbox } from "../../../../ui/input-checkbox/input-checkbox";
import { InputSearch } from "../../../../ui/input-search/input-search";
import { InputSelect } from "../../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../../ui/input-select-option/input-select-option";
import { InputWrapper } from "../../../../ui/input-wrapper/input-wrapper";
import { PageFailed } from "../../../../ui/page-message/page-message";
import { WindowLoaderBlock } from "../../../../ui/window-loader-block/window-loader-block";
import { ask } from "../../ask";
import { RouteLink } from "../../route-link";
import { PageControls } from "../../tables/page-controls";
import { PeopleTable } from "../../tables/people-table";
import { TableLine } from "../../tables/table-line";
import { filterSchools, goToPage, importSchoolNames, loadSchools, searchSchools, setVerified } from "./actions";
import type { SchoolTableState, VerifiedFilter } from "./state";

const STR_HEADERS = ["Name", "Internal Name", "Verified"];
const STR_SEARCH = "Search...";
const STR_FILTERS: Readonly<Record<VerifiedFilter, string>> = { All: "All schools", Verified: "Verified", Unverified: "Unverified" };
const STR_IMPORT = "Import schools";
const STR_EXISTING_NAMES = "Duplicate/existing names";
const STR_ALL_IMPORTED = "All names were imported";
const STR_BACK = "Back";
const STR_NO_NAME = "School without a name";
export const STR_UNVERIFY = {
  title: "Take the verification back",
  message: "Are you sure that this school should no longer be verified?",
  confirmText: "Take back",
  cancelText: "Cancel",
};

const VERIFIED_FILTERS = ["All", "Verified", "Unverified"] as const;

export interface SchoolTableProps {
  table: SchoolTableState;
}

export function SchoolTable(props: SchoolTableProps): JSX.Element {
  const { table } = props;
  loadSchools(table);
  return (
    <span data-component="SchoolTable">
      <WindowLoaderBlock visible={table.loader.isLoading() || table.tasks.isRunning()} />
      <Show when={table.view.signal()} keyed>
        {(view) => (view === "Table" ? <Schools table={table} /> : <ImportAnswer table={table} existingNames={view.existingNames} />)}
      </Show>
    </span>
  );
}

function ImportAnswer(props: { table: SchoolTableState; existingNames: readonly string[] }): JSX.Element {
  const goBack = (): void => {
    props.table.view.set("Table");
    loadSchools(props.table);
  };
  return (
    <div>
      <h3>{props.existingNames.length === 0 ? STR_ALL_IMPORTED : STR_EXISTING_NAMES}</h3>
      <button ref={onCapture("click", goBack)}>{STR_BACK}</button>
      <For each={props.existingNames}>{(name) => <div>{name}</div>}</For>
    </div>
  );
}

function Schools(props: SchoolTableProps): JSX.Element {
  const { table } = props;
  // Boxed: the list of pages is made anew with every answer.
  const pages = routedMemo(() => {
    const count = table.totalPages.signal();
    return count === null ? undefined : { count };
  });
  const isNextDisabled = (): boolean => table.activePage.signal() + 1 >= (table.totalPages.signal() ?? 0);
  let fileInput: HTMLInputElement | undefined;
  const importNames = (): void => {
    const file = fileInput?.files?.item(0) ?? null;
    if (fileInput === undefined || file === null) return;
    importSchoolNames(table, file);
    // So that choosing the same file again counts as a change
    fileInput.value = "";
  };
  return (
    <>
      <PeopleTable
        headers={STR_HEADERS}
        hasBar
        search={<InputSearch placeholder={STR_SEARCH} value={table.query.get()} onSearch={({ query }) => searchSchools(table, query)} />}
        controls={
          <>
            <InputSelect value={STR_FILTERS[table.verified.signal()]}>
              <For each={VERIFIED_FILTERS}>
                {(filter) => (
                  <InputSelectOption
                    selected={table.verified.signal() === filter}
                    onSelected={({ selected }) => {
                      if (selected) filterSchools(table, filter);
                    }}
                  >
                    {STR_FILTERS[filter]}
                  </InputSelectOption>
                )}
              </For>
            </InputSelect>
            <PageControls
              activePage={table.activePage.signal()}
              pages={emitted(pages)}
              isNextDisabled={isNextDisabled()}
              onGoToPrevious={() => goToPage(table, Math.max(table.activePage.get() - 1, 0))}
              onGoToNext={() => goToPage(table, table.activePage.get() + 1)}
              onGoToPage={(page) => goToPage(table, page)}
            />
            <InputWrapper label={STR_IMPORT}>
              <input
                type="file"
                disabled={table.tasks.isRunning()}
                accept="text/csv"
                ref={[(element: HTMLInputElement) => { fileInput = element; }, onCapture("change", importNames)]}
              />
            </InputWrapper>
          </>
        }
      >
        <For each={table.schools.signal()}>{(school, at) => <SchoolRow table={table} school={school} even={at() % 2 === 1} />}</For>
      </PeopleTable>
      <Show when={table.hasFailed.signal()}>
        <PageFailed onRetry={() => loadSchools(table)} />
      </Show>
    </>
  );
}

function SchoolRow(props: { table: SchoolTableState; school: AdminSchool; even: boolean }): JSX.Element {
  const { table, school } = props;
  // Boxed: a change that doesn't come about shows the box anew.
  const shown = createMutable({ isVerified: school.verified });
  const showSaved = (): void => shown.set({ isVerified: school.verified });
  const toggle = (isVerified: boolean): void => {
    shown.set({ isVerified });
    if (isVerified) setVerified(table, school.id, true, showSaved);
    else
      ask(STR_UNVERIFY, (isConfirmed) => {
        if (isConfirmed) setVerified(table, school.id, false, showSaved);
        else showSaved();
      });
  };
  return (
    <TableLine even={props.even}>
      <div>
        <RouteLink route={{ Schools: { School: school.id } }}>{school.school_name === "" ? STR_NO_NAME : school.school_name}</RouteLink>
      </div>
      <Show when={school.internal_school_name} fallback={<div />} keyed>
        {(internalName) => <div dir="auto">{internalName.name}</div>}
      </Show>
      <Show when={shown.signal()} keyed>
        {({ isVerified }) => <InputCheckbox checked={isVerified} onToggle={({ value }) => toggle(value)} />}
      </Show>
    </TableLine>
  );
}
