// A dialog with the QR code of a student code's page, which can be saved as a file.
//
// Owns: components/src/qr_dialog. Consumers: ui/share-asset, the classroom's code sessions. Cases: qr-dialog.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { downloadUrl } from "../../lib/download-url";
import { onCapture, onWindow } from "../../lib/listen";
import { routedOnCleanup } from "../../lib/routed";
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
// Characters that a file name cannot have are left out.
export function qrFileName(code: string, jigName: string, codeName: string | null, ending: "svg" | "csv" = "svg"): string {
  const names = codeName === null ? [code, jigName] : [codeName, code, jigName];
  return `${names.map((name) => name.replace(/[\\/:*?"<>|\p{Cc}]/gu, "").replaceAll(" ", "-")).join("_")}.${ending}`;
}

export function QrDialog(props: QrDialogProps): JSX.Element {
  const { fileName, url } = untrack(() => ({
    fileName: qrFileName(props.code, props.jigName, props.codeName),
    url: URL.createObjectURL(
      new Blob([qrCodeSvg(window.location.origin + routeToString({ Kids: { StudentCode: props.code } }), WIDTH)], { type: "image/svg+xml" }),
    ),
  }));
  routedOnCleanup(() => URL.revokeObjectURL(url));
  const close = (): void => props.onClose();
  onWindow("keydown", (event) => {
    if (event.key === "Escape") close();
  });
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
