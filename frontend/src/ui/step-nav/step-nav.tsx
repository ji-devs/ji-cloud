// One numbered step of an editor's step bar (elements/src/core/nav/step-nav.ts). Consumers: module editor sidebar and
// preview header; the click listener is on the host.
//
// Legacy behavior: a locked step is locked for the eye only; the caller's click handler decides, and nothing tells
// assistive technology that it is disabled (step-nav.ts:114-126, PB-Q-_shared-chrome-81).
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../host";
import styles from "./step-nav.module.css";

const STR_LOCKED = "Locked";

export interface StepNavProps {
  number?: number | undefined;
  label?: string | undefined;
  completed?: boolean | undefined;
  active?: boolean | undefined;
  dense?: boolean | undefined;
  /** A locked step cannot be opened (Assess & Review JIGs lock the Content step of card activities). */
  locked?: boolean | undefined;
  /** The last step of the bar, which draws no line to a next one (step-nav.ts:84-86). */
  last?: boolean | undefined;
  host?: HostProps | undefined;
}

export function StepNav(props: StepNavProps): JSX.Element {
  const root = hostAttrs("StepNav", styles["host"], () => props.host);
  return (
    <span
      {...root}
      data-completed={props.completed ?? false}
      data-active={props.active ?? false}
      data-dense={props.dense ?? false}
      data-locked={props.locked ?? false}
      data-last={props.last ?? false}
    >
      <section class={styles["section"]}>
        <div class={styles["circle"]} title={props.locked === true ? STR_LOCKED : ""} data-testid="moduleEditor.stepCircle">
          <Show when={props.locked === true} fallback={props.number ?? 1}>
            <svg class={styles["lock"]} viewBox="0 0 16 16" aria-label={STR_LOCKED}>
              <rect x="3" y="7" width="10" height="8" rx="2" fill="currentColor" />
              <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6" />
            </svg>
          </Show>
        </div>
        <p class={styles["label"]}>{props.label ?? ""}</p>
      </section>
      <div class={styles["line"]} />
    </span>
  );
}
