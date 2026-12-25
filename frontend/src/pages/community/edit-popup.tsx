// The card of a popup that edits a member or a circle: a heading, an X and the fields
// (member_details/edit_{about,bio,image}/dom.rs, circle_details/edit_{about,name,image}/dom.rs).
//
// Consumers: edit-image, member-details, circle-details. Cases: the tests of those pages.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../lib/listen";
import { FaButton } from "../../ui/fa-button/fa-button";
import { PopupBody } from "../../ui/popup-body/popup-body";
import styles from "./edit-popup.module.css";

export interface EditPopupProps {
  /** The Rust component's name. */
  name: string;
  heading: string;
  onClose: () => void;
  /** The popup's size; default 90vw, at most 800px. */
  class?: string | undefined;
  /** Elements with data-slot="body". */
  body: JSX.Element;
}

export function EditPopup(props: EditPopupProps): JSX.Element {
  return (
    <div data-component={props.name} class={props.class ?? styles["host"]}>
      <PopupBody
        host={{ class: styles["popup"] }}
        close={<FaButton icon="fa-regular fa-xmark" host={{ class: styles["close"], "data-slot": "close", ref: onCapture("click", () => props.onClose()) }} />}
        heading={<h3 data-slot="heading">{props.heading}</h3>}
        body={props.body}
      />
    </div>
  );
}
