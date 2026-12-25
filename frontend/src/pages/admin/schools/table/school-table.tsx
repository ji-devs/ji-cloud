// The table of the schools with the search, the filter, the pages and the import of names
// (frontend/apps/crates/entry/admin/src/schools/table/dom.rs).
//
// Consumers: schools. Cases: ../schools.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { AdminSchool } from "../../../../contract/index";
import { handleCrash, unwrapJi } from "../../../../lib/crash";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedEffect, routedMemo } from "../../../../lib/routed";
import { InputCheckbox } from "../../../../ui/input-checkbox/input-checkbox";
import { InputSearch } from "../../../../ui/input-search/input-search";
import { InputSelect } from "../../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../../ui/input-select-option/input-select-option";
import { InputWrapper } from "../../../../ui/input-wrapper/input-wrapper";
import { WindowLoaderBlock } from "../../../../ui/window-loader-block/window-loader-block";
import { PageControls } from "../../tables/page-controls";
import { PeopleTable } from "../../tables/people-table";
import { TableLine } from "../../tables/table-line";
import { navigateTo } from "../actions";
import { setQuery, setVerifiedFilter, type SchoolsState, type VerifiedFilter } from "../state";
import { goToPage, loadData, setVerified, uploadSchoolImportCsv } from "./actions";
import { createSchoolTableState, type SchoolTableState } from "./state";

const STR_HEADERS = ["Name", "Internal Name", "Verified"];
const STR_SEARCH = "Search...";
const STR_FILTERS: Readonly<Record<VerifiedFilter, string>> = { All: "All schools", Verified: "Verified", Unverified: "Unverified" };
const STR_IMPORT = "Import schools";
const STR_EXISTING_NAMES = "Duplicate/existing names";
const STR_BACK = "Back";

const VERIFIED_FILTERS = ["All", "Verified", "Unverified"] as const;

export interface SchoolTableProps {
  schools: SchoolsState;
}

export function SchoolTable(props: SchoolTableProps): JSX.Element {
  const state = createSchoolTableState(props.schools);
  const { loader, searchFilters } = props.schools;
  // Legacy behavior: the list is requested twice, because the watch on the filters starts with a first change that no one
  // made; it drops the first request on its way (schools/table/dom.rs:15-23, PB-Q-admin-people-32).
  loadData(state);
  Promise.resolve()
    .then(() => loadData(state))
    .then(undefined, handleCrash);
  routedEffect(() => ({ change: searchFilters.changes.signal() }), () => loadData(state), { defer: true });
  return (
    <span data-component="SchoolTable">
      <WindowLoaderBlock visible={loader.isLoading()} />
      <Show when={state.view.signal()} keyed>
        {(view) => (view === "Table" ? <Schools table={state} /> : <ImportAnswer table={state} existingNames={view.existingNames} />)}
      </Show>
    </span>
  );
}

/** Legacy behavior: Back shows the list as it was before the import (schools/table/dom.rs:43-48, PB-Q-admin-people-36). */
function ImportAnswer(props: { table: SchoolTableState; existingNames: readonly string[] }): JSX.Element {
  return (
    <div>
      <h3>{STR_EXISTING_NAMES}</h3>
      <button ref={onCapture("click", () => props.table.view.set("Table"))}>{STR_BACK}</button>
      <For each={props.existingNames}>{(name) => <div>{name}</div>}</For>
    </div>
  );
}

function Schools(props: { table: SchoolTableState }): JSX.Element {
  const { table } = props;
  const filters = table.parent.searchFilters;
  // Boxed: the list of pages is made anew with every answer.
  const pages = routedMemo(() => {
    const count = table.totalPages.signal();
    return count === null ? undefined : { count };
  });
  const isNextDisabled = (): boolean => {
    const count = table.totalPages.signal();
    return count === null || filters.activePage.signal() === Math.max(count - 1, 0);
  };
  let fileInput: HTMLInputElement | undefined;
  const importNames = (): void => {
    const file = unwrapJi(fileInput?.files).item(0);
    if (file !== null) uploadSchoolImportCsv(table, file);
  };
  // Legacy behavior: after a visit to a school the search still applies but its box is empty (schools/table/dom.rs:68-74, PB-Q-admin-people-33).
  return (
    <PeopleTable
      headers={STR_HEADERS}
      hasBar
      search={<InputSearch placeholder={STR_SEARCH} onSearch={({ query }) => setQuery(filters, query)} />}
      controls={
        <>
          <InputSelect value={STR_FILTERS[filters.verified.signal()]}>
            <For each={VERIFIED_FILTERS}>
              {(filter) => (
                <InputSelectOption
                  selected={filters.verified.signal() === filter}
                  onSelected={({ selected }) => {
                    if (selected) setVerifiedFilter(filters, filter);
                  }}
                >
                  {STR_FILTERS[filter]}
                </InputSelectOption>
              )}
            </For>
          </InputSelect>
          <PageControls
            activePage={filters.activePage.signal()}
            pages={emitted(pages)}
            isNextDisabled={isNextDisabled()}
            onGoToPrevious={() => goToPage(table, Math.max(filters.activePage.get() - 1, 0))}
            onGoToNext={() => goToPage(table, filters.activePage.get() + 1)}
            onGoToPage={(page) => goToPage(table, page)}
          />
          <InputWrapper label={STR_IMPORT}>
            <input
              type="file"
              disabled={table.uploading.signal()}
              accept="text/csv"
              ref={[(element: HTMLInputElement) => { fileInput = element; }, onCapture("change", importNames)]}
            />
          </InputWrapper>
        </>
      }
    >
      <For each={table.schools.signal()}>{(school, at) => <SchoolRow table={table} school={school} even={at() % 2 === 1} />}</For>
    </PeopleTable>
  );
}

/** `even`: of all children of the old table, where four controls came before the rows. */
function SchoolRow(props: { table: SchoolTableState; school: AdminSchool; even: boolean }): JSX.Element {
  const { table, school } = props;
  return (
    <TableLine even={props.even}>
      <a dir="auto" ref={onCapture("click", () => navigateTo(table.parent, { School: school.id }))}>
        {school.school_name}
      </a>
      <Show when={school.internal_school_name} fallback={<div />} keyed>
        {(internalName) => <div dir="auto">{internalName.name}</div>}
      </Show>
      <InputCheckbox
        checked={school.verified}
        disabled={school.verified}
        onToggle={({ value }) => {
          if (!school.verified) setVerified(table, school.id, value);
        }}
      />
    </TableLine>
  );
}
