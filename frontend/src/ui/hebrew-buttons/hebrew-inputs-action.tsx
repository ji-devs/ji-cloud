// One helper of the Hebrew row: an icon with its hover and active pictures.
//
// Owns: elements/src/core/hebrew-buttons/action.ts.
// Consumers: ./hebrew-buttons.tsx, which listens for the click on the host.
// Cases: hebrew-buttons.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import styles from "./hebrew-inputs-action.module.css";

export type HebrewPopup = "sefaria" | "dicta" | "keyboard";

export interface HebrewInputsActionProps {
  kind: HebrewPopup;
  active: boolean;
  host?: HostProps | undefined;
}

export function HebrewInputsAction(props: HebrewInputsActionProps): JSX.Element {
  const root = hostAttrs("HebrewInputsAction", styles["host"], () => props.host);
  // tabindex: Safari gives a clicked <button> no focus, and ui/input-textarea-content needs the click's relatedTarget to
  // be inside this row (https://stackoverflow.com/a/42764495/5253155). On the old shadow host it also took the <button>
  // out of the Tab order; without a shadow root the <button> needs its own. With the <button> in that order, Tab in a
  // card's text went to it and the text took the focus back: the keyboard could not leave the card.
  // A press keeps the focus, and the cursor, in the text the keyboard then types into.
  return (
    <span {...root} onMouseDown={(event) => event.preventDefault()} data-testid="hebrew.action" tabindex={-1} data-kind={props.kind} data-active={props.active ? "" : undefined}>
      <button type="button" tabindex={-1} class={styles["button"]}>
        <ImgUi path={`core/hebrew-buttons/${props.kind}.svg`} host={{ class: [styles["img"], styles["default"]] }} />
        <ImgUi path={`core/hebrew-buttons/${props.kind}-hover.svg`} host={{ class: [styles["img"], styles["hover"]] }} />
        <ImgUi path={`core/hebrew-buttons/${props.kind}-active.svg`} host={{ class: [styles["img"], styles["active"]] }} />
      </button>
    </span>
  );
}
