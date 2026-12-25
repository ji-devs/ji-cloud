// The popup at the end of a play: a cup for the score, the score, and for Assess & Review JIGs the questions to review
// (elements/src/entry/asset/play/jig/done-popup.ts, popup-base.ts). Consumers: done-dialog.
// Cases: jig-play-done-popup.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { DIR_AUTO } from "../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import type { ReviewItem } from "./assess-review";
import base from "./popup-base.module.css";
import styles from "./jig-play-done-popup.module.css";

export const STR_SCORE = "SCORE";
export const STR_REVIEW = "Questions to review";

export interface JigPlayDonePopupProps {
  /** Without it no score shows. */
  score?: number | undefined;
  /** Without it the cup is gold. It may be above 100. */
  percentage?: number | undefined;
  /** The questions missed in this play; none hides the list. */
  reviewItems?: readonly ReviewItem[] | undefined;
  actions?: JSX.Element;
  host?: HostProps | undefined;
}

/** The image for a percentage of the points. */
export function finishImagePath(percentage: number | undefined): string {
  if (percentage === undefined) return "entry/jig/play/jig-finish.gif";
  if (percentage === 0) return "entry/jig/play/jig-finish-tryagain.gif";
  if (percentage <= 33) return "entry/jig/play/jig-finish-bronze.gif";
  if (percentage <= 66) return "entry/jig/play/jig-finish-silver.gif";
  return "entry/jig/play/jig-finish.gif";
}

export function JigPlayDonePopup(props: JigPlayDonePopupProps): JSX.Element {
  const root = hostAttrs("JigPlayDonePopup", `${base["host"]} ${styles["host"]}`, () => props.host);
  const items = (): readonly ReviewItem[] => props.reviewItems ?? [];
  return (
    <span {...root} data-reviewing={items().length > 0 ? "" : undefined}>
      <div class={[base["topSection"], styles["topSection"]]}>
        <div class={styles["finishImage"]}>
          <ImgUi path={finishImagePath(props.percentage)} host={{ class: styles["cup"] }} />
        </div>
        <Show when={props.score !== undefined}>
          <div>
            <h3 class={styles["scoreLabel"]}>{STR_SCORE}</h3>
            <h2 class={styles["score"]}>
              {props.score}{" "}
              <Show when={props.percentage !== undefined}>
                <span class={styles["percentage"]}>({props.percentage}%)</span>
              </Show>
            </h2>
          </div>
        </Show>
        <Show when={items().length > 0}>
          <section class={styles["review"]}>
            <h4 class={styles["reviewHeading"]}>{STR_REVIEW}</h4>
            <ol data-shadow class={styles["reviewList"]}>
              <For each={items()}>
                {(item) => (
                  <li class={styles["reviewItem"]}>
                    <span dir={DIR_AUTO}>{item.question}</span>
                    <span class={styles["answer"]} dir={DIR_AUTO}>
                      {item.answer}
                    </span>
                  </li>
                )}
              </For>
            </ol>
          </section>
        </Show>
      </div>
      <div class={base["actions"]}>{props.actions}</div>
    </span>
  );
}
