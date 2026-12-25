// The layout of the unit form (elements/src/entry/asset/edit/pages/unit-edit.ts). Consumer: unit-editor.tsx, which passes
// `styles.unitPlay` of this layout to the picture of the content.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../../../ui/host";
import styles from "./unit-edit.module.css";

const STR_HEADER_FIRST = "Create a Course";
const STR_HEADER_SECOND = "Build your course by inserting links, files, and videos";

export interface UnitEditProps {
  /** The three kinds of content. */
  readonly controls: JSX.Element;
  readonly bodyInput: JSX.Element;
  readonly unitPlay: JSX.Element;
  readonly name: JSX.Element;
  readonly description: JSX.Element;
  readonly add: JSX.Element;
}

export function UnitEdit(props: UnitEditProps): JSX.Element {
  const root = hostAttrs("UnitEdit", styles["host"], () => undefined);
  return (
    <span {...root}>
      <div class={styles["header"]}>
        <h1 class={styles["title"]}>{STR_HEADER_FIRST}</h1>
        <h3 class={styles["subtitle"]}>{STR_HEADER_SECOND}</h3>
      </div>
      <div class={styles["mainWrapper"]}>
        <main class={styles["page"]}>
          <div class={styles["widthHolder"]}>
            <div class={styles["controls"]}>{props.controls}</div>
            <div class={styles["main"]}>
              <div class={styles["column"]}>
                {props.bodyInput}
                {props.unitPlay}
              </div>
              <div class={styles["column"]}>
                {props.name}
                {props.description}
              </div>
            </div>
            <div class={styles["save"]}>{props.add}</div>
          </div>
        </main>
      </div>
    </span>
  );
}
