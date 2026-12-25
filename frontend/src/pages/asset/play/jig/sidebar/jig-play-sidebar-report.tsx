// The form of a report: a reason and a button (elements/src/entry/asset/play/jig/sidebar/report.ts).
// Consumers: sidebar-report. Cases: sidebar-report.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import styles from "./jig-play-sidebar-report.module.css";

export interface JigPlaySidebarReportProps {
  /** data-slot "select". */
  select?: JSX.Element;
  /** data-slot "button". It must be type="button": the slotted button belonged to no form, so it submitted nothing. */
  button?: JSX.Element;
  host?: HostProps | undefined;
}

export function JigPlaySidebarReport(props: JigPlaySidebarReportProps): JSX.Element {
  const root = hostAttrs("JigPlaySidebarReport", styles["host"], () => props.host);
  return (
    <span {...root}>
      <form data-shadow class={styles["form"]}>
        {props.select}
        {props.button}
      </form>
    </span>
  );
}
