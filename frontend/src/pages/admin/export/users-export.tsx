// The filters of the users' export, and its link (frontend/apps/crates/entry/admin/src/export/dom.rs:58-167).
// Consumers: export.tsx. Cases: export.test.tsx.
import type { JSX } from "@solidjs/web";
import type { DateFilterType } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import type { Mutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { ChoiceSelect } from "./choice-select";
import { setDate, usersExportUrl, type ExportState } from "./state";

const STR_FILTER_BY = "Filter by";
const STR_USER_STATUS = "User status";
const STR_FROM_DATE = "From date";
const STR_TO_DATE = "To date";
const STR_EXPORT = "Export";
const STR_DATE_FILTERS: readonly (readonly [DateFilterType, string])[] = [
  ["onlynew", "Only new records"],
  ["onlyupdated", "Only updated records"],
  ["either", "New or updated records"],
];
const STR_STATUSES: readonly (readonly [boolean | null, string])[] = [
  [null, "All users"],
  [false, "Active only"],
  [true, "Blocked only"],
];
const DATE_PATTERN = "\\d{4}-\\d{2}-\\d{2}";

export interface UsersExportProps {
  state: ExportState;
}

export function UsersExport(props: UsersExportProps): JSX.Element {
  // Legacy behavior: the inputs never show the stored date, so they are empty when the page makes them again
  // (export/dom.rs:112-140, PB-Q-admin-curation-46).
  const dateInput = (date: Mutable<string | null>): JSX.Element => (
    <input type="date" pattern={DATE_PATTERN} ref={(element) => onCapture("input", () => setDate(date, element.value))(element)} />
  );
  return (
    <div style={{ display: "contents" }}>
      <ChoiceSelect label={STR_FILTER_BY} options={STR_DATE_FILTERS} value={props.state.dateFilterType} />
      <ChoiceSelect label={STR_USER_STATUS} options={STR_STATUSES} value={props.state.blockedFilter} />
      <InputWrapper label={STR_FROM_DATE}>{dateInput(props.state.fromDate)}</InputWrapper>
      <InputWrapper label={STR_TO_DATE}>{dateInput(props.state.toDate)}</InputWrapper>
      <ButtonRect kind="filled" color="blue" href={usersExportUrl(props.state)}>
        {STR_EXPORT}
      </ButtonRect>
    </div>
  );
}
