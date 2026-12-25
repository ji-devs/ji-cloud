// The filters of the users' export, and its link (frontend/apps/crates/entry/admin/src/export/dom.rs:58-167).
// Consumers: export.tsx. Cases: export.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { DateFilterType } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import type { Mutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { ChoiceSelect } from "./choice-select";
import { areDatesReversed, setDate, usersExportUrl, type ExportState } from "./state";

const STR_FILTER_BY = "Filter by";
const STR_USER_STATUS = "User status";
const STR_FROM_DATE = "From date";
const STR_TO_DATE = "To date";
const STR_REVERSED = "The first date is later than the second one.";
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
  // The first value only: a date that is being typed must not be written over
  const dateInput = (date: Mutable<string | null>): JSX.Element => (
    <input type="date" pattern={DATE_PATTERN} defaultValue={date.get()?.slice(0, 10) ?? ""} ref={(element) => onCapture("input", () => setDate(date, element.value))(element)} />
  );
  return (
    <div style={{ display: "contents" }}>
      <ChoiceSelect label={STR_FILTER_BY} options={STR_DATE_FILTERS} value={props.state.dateFilterType} />
      <ChoiceSelect label={STR_USER_STATUS} options={STR_STATUSES} value={props.state.blockedFilter} />
      <InputWrapper label={STR_FROM_DATE}>{dateInput(props.state.fromDate)}</InputWrapper>
      <InputWrapper label={STR_TO_DATE}>{dateInput(props.state.toDate)}</InputWrapper>
      <Show when={areDatesReversed(props.state)}>
        <p role="alert" style={{ color: "var(--red-alert)", margin: "0" }}>
          {STR_REVERSED}
        </p>
      </Show>
      <ButtonRect kind="filled" color="blue" disabled={areDatesReversed(props.state)} href={usersExportUrl(props.state)}>
        {STR_EXPORT}
      </ButtonRect>
    </div>
  );
}
