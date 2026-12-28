// The window of "Scan my card" (frontend/apps/crates/entry/kids/src/kidzone/scan.rs:129-161).
// Consumers: kid-zone-page. Cases: scanner.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { routedOnCleanup, routedOnSettled } from "../../../lib/routed";
import { Icon } from "./icon";
import { Said } from "./said";
import styles from "./styles.module.css";
import { watch, type Scanner } from "./scanner";

const STR_TITLE = "Scan my card";
const STR_SPOKEN = "Hold your card in front of the camera.";
const STR_CLOSE = "Close";

export interface ScannerDialogProps {
  /** Read once. */
  scanner: Scanner;
  onClose: () => void;
}

export function ScannerDialog(props: ScannerDialogProps): JSX.Element {
  const { scanner } = props;
  let dialog: HTMLDialogElement | undefined;
  let video: HTMLVideoElement | undefined;
  routedOnSettled(() => {
    if (video !== undefined) watch(scanner, video);
    dialog?.showModal();
  });
  // Closing it, not only removing it, puts the focus back where it was.
  routedOnCleanup(() => dialog?.close());
  return (
    <dialog
      class={styles["scanner"]}
      aria-label={STR_TITLE}
      ref={[
        (element: HTMLDialogElement) => {
          dialog = element;
        },
        onCapture("cancel", () => props.onClose()),
      ]}
    >
      <Said words={() => STR_SPOKEN}>
        <h2>{STR_TITLE}</h2>
      </Said>
      <p role="status">{scanner.message.signal()}</p>
      <video
        playsinline
        aria-hidden="true"
        hidden={scanner.hasNoCamera.signal()}
        ref={(element) => {
          video = element;
          element.muted = true;
        }}
      />
      <button class={styles["button"]} type="button" ref={onCapture("click", () => props.onClose())}>
        <Icon name="fa-regular fa-xmark" />
        {STR_CLOSE}
      </button>
    </dialog>
  );
}
