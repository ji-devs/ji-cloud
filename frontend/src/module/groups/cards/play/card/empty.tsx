// The place of a card that is not there: a dashed box with a question mark, or a translucent box.
//
// Owns: components/src/module/_groups/cards/play/card/dom/empty.rs and the empty-card element
// (elements/src/module/_groups/cards/play/card/empty.ts).
// Consumers: the player and the settings preview of Matching.
// Cases: card.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { ThemeId } from "../../../../../contract/index";
import { themeIdStr } from "../../../../../lib/themes";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { getEmptyStyle } from "../../helpers";
import type { Size } from "../../lookup";
import { SIZE_ID } from "./common";
import styles from "./styles.module.css";

/** EmptyKind, by its id (empty.rs:13). */
export type EmptyKind = "question" | "translucent";

export interface EmptyCardProps {
  readonly kind: EmptyKind;
  readonly themeId: ThemeId;
  readonly size: Size;
  /** Something is dragged over it. Default false. */
  readonly active?: boolean;
  readonly host?: HostProps;
}

// The translucent box holds a no-break space.
const STR_BLANK = "\u00a0";

const QUESTION_MARK_PATH =
  "M124.118,19.591a19.617,19.617,0,0,0-39.234,0h11.6a8.018,8.018,0,1,1,11.962,6.962v.007a19.677,19.677,0,0,0-8.451,9.914h0a19.541,19.541,0,0,0-1.128,4.489h.011v3.468h11.854V40.964h-.022a8.051,8.051,0,0,1,3.733-4.489h-.011A19.552,19.552,0,0,0,124.118,19.591Z";

export function EmptyCard(props: EmptyCardProps): JSX.Element {
  const theme = (): string => themeIdStr(props.themeId);
  const fill = (): JSX.CSSProperties => ({ fill: `var(--theme-${theme()}-cards-border-color)` });
  const root = hostAttrs("EmptyCard", `${styles["host"]} ${styles["empty"]}`, () => props.host);
  return (
    <span
      {...root}
      data-size={SIZE_ID[props.size]}
      data-kind={props.kind}
      data-active={props.active === true ? "" : undefined}
    >
      <section class={styles["section"]}>
        <Show when={props.kind === "question"} fallback={<div class={[styles["content"], styles["translucent"]]}>{STR_BLANK}</div>}>
          <div class={[styles["content"], styles["questionMark"]]} style={getEmptyStyle(theme(), props.active === true, 0.7)}>
            <svg class={styles["questionMarkIcon"]} xmlns="http://www.w3.org/2000/svg" width="39.234" height="61.713" viewBox="0 0 39.234 61.713">
              <g data-name="noun_question mark_2152791" transform="translate(-186.501 -276.296)">
                <g data-name="Group 15074" transform="translate(101.617 276.287)">
                  <path style={fill()} data-name="Path 155363" d={QUESTION_MARK_PATH} />
                  <circle style={fill()} data-name="Ellipse 613" cx="7" cy="7" r="7" transform="translate(99 47.722)" />
                </g>
              </g>
            </svg>
          </div>
        </Show>
      </section>
    </span>
  );
}
