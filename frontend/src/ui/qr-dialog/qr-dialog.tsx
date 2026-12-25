// A dialog with the QR code of a student code's page, which can be saved as a file.
//
// Owns: components/src/qr_dialog. Consumers: ui/share-asset, the classroom's code sessions. Cases: qr-dialog.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { downloadUrl } from "../../lib/download-url";
import { onCapture } from "../../lib/listen";
import { routeToString } from "../../lib/routes";
import { FaButton } from "../fa-button/fa-button";
import { ModalDialog } from "../modal-dialog/modal-dialog";
import { qrCodeSvg } from "./qr-code";
import styles from "./qr-dialog.module.css";

const STR_DOWNLOAD = "Download";
const WIDTH = 200;

export interface QrDialogProps {
  /** The student code with its leading zeros, the JIG's name and the code's own; read once. */
  code: string;
  jigName: string;
  codeName: string | null;
  onClose: () => void;
}

/** QrDialog::new_jig_code. */
// Legacy behavior: components/src/qr_dialog/state.rs:36-39 (PB-Q-_shared-chrome-43): the saved file has no extension, and
// of the characters a file name cannot have only spaces are replaced.
export function qrFileName(code: string, jigName: string, codeName: string | null): string {
  const names = codeName === null ? [code, jigName] : [codeName, code, jigName];
  return names.map((name) => name.replaceAll(" ", "-")).join("_");
}

export function QrDialog(props: QrDialogProps): JSX.Element {
  // Legacy behavior: components/src/qr_dialog/state.rs:47-59 (PB-Q-classroom-23): every opening makes a new address that
  // is never revoked, and Escape does not close the dialog.
  const { fileName, url } = untrack(() => ({
    fileName: qrFileName(props.code, props.jigName, props.codeName),
    url: URL.createObjectURL(
      new Blob([qrCodeSvg(window.location.origin + routeToString({ Kids: { StudentCode: props.code } }), WIDTH)], { type: "image/svg+xml" }),
    ),
  }));
  const close = (): void => props.onClose();
  return (
    <ModalDialog
      onCancel={close}
      onClick={(event) => {
        event.stopPropagation();
        close();
      }}
    >
      <div class={styles["body"]} onClick={(event) => event.stopPropagation()}>
        <FaButton icon="fa-regular fa-xmark" host={{ class: styles["button"], ref: onCapture("click", close) }} />
        <img class={styles["image"]} src={url} />
        <FaButton
          icon="fa-solid fa-square-down"
          host={{ class: [styles["button"], styles["download"]], title: STR_DOWNLOAD, ref: onCapture("click", () => downloadUrl(fileName, url)) }}
        />
      </div>
    </ModalDialog>
  );
}
