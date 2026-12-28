// The file in a message of the teacher, with the reason when it was refused
// (elements/src/entry/asset/ai-creator/chat.ts:472-514). Consumer: chat-entry.tsx. Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs } from "../../../../ui/host";
import styles from "./file-chip.module.css";
import type { FileChip as File } from "./state";

const STR_FILE_ICON = "📄 ";

export function FileChip(props: { readonly file: File }): JSX.Element {
  const root = hostAttrs("AiCreatorFileChip", styles["host"], () => ({ "data-testid": "aiBoundary.fileChip" }));
  return (
    <span {...root} data-refused={props.file.error === "" ? undefined : ""}>
      {STR_FILE_ICON}
      <span dir="auto">{props.file.name}</span>
      <Show when={props.file.error !== ""}>
        <span class={styles["reason"]}>{props.file.error}</span>
      </Show>
    </span>
  );
}
