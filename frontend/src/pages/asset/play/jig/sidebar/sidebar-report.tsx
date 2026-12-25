// The report area of the information popup: a button, the form, or the button with a note
// (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/report.rs).
// Consumers: sidebar-info-popup. Cases: sidebar-report.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { JigReportType } from "../../../../../contract/index";
import { onCapture } from "../../../../../lib/listen";
import { ButtonRect } from "../../../../../ui/button-rect/button-rect";
import { JigPlaySidebarReport } from "./jig-play-sidebar-report";
import { sendReport, type SidebarState } from "./state";

const STR_REPORT = "Report";
const STR_REPORT_SENT = "Your report has been sent.";

/** The reasons in the order of the list (JigReportType::as_str). */
export const REPORT_TYPES: readonly (readonly [type: JigReportType, label: string])[] = [
  ["offensive", "Offensive"],
  ["copyrightInfringement", "Copyright Infringement"],
  ["spam", "Spam"],
  ["privacy", "Privacy"],
  ["jiTapGameNotPlaying", "JIG Not Playing"],
  ["other", "Other"],
];

/** The option's value: the reason as JSON, quotes included (JigReportType::to_value_str). */
function valueOf(type: JigReportType): string {
  return JSON.stringify(type);
}

export interface SidebarReportProps {
  /** Read once. */
  state: SidebarState;
}

export function SidebarReport(props: SidebarReportProps): JSX.Element {
  const state = props.state;
  let select: HTMLSelectElement | undefined;
  // Legacy behavior: the reason chosen before stays when the form is made again and shows none, so sending it sends that
  // reason (frontend/apps/crates/entry/asset/play/src/jig/sidebar/dom/report.rs:32-34,57-74,
  // PB-T070-play-report-reason-kept).
  const chooseReason = (): void => {
    const value = select?.value;
    state.reportType = REPORT_TYPES.find(([type]) => valueOf(type) === value)?.[0] ?? null;
  };
  return (
    <Show
      when={state.reportStatus.signal() === "Active"}
      fallback={
        <>
          <ButtonRect color="blue" host={{ "data-slot": "report", ref: onCapture("click", () => state.reportStatus.set("Active")) }}>
            {STR_REPORT}
          </ButtonRect>
          <Show when={state.reportStatus.signal() === "Sent"}>
            <span data-slot="report-sent">{STR_REPORT_SENT}</span>
          </Show>
        </>
      }
    >
      <JigPlaySidebarReport
        host={{ "data-slot": "report" }}
        select={
          <select
            data-slot="select"
            ref={[(element: HTMLSelectElement) => (select = element), onCapture("change", chooseReason)]}
          >
            <option />
            {REPORT_TYPES.map(([type, label]) => (
              <option value={valueOf(type)}>{label}</option>
            ))}
          </select>
        }
        button={
          <button type="button" data-slot="button" ref={onCapture("click", () => sendReport(state))}>
            {STR_REPORT}
          </button>
        }
      />
    </Show>
  );
}
