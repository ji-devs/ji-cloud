// The way to the AI Creator at the top of an empty JIG in the editor (elements/src/entry/asset/ai-creator/entry-points.ts,
// EditorButton). Consumer: the module picker of pages/asset/edit. Cases: ai-creator.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./ai-creator-editor-button.module.css";
import { Sparkle } from "./sparkle";

const STR_AI_CREATOR = "AI Creator";

export function AiCreatorEditorButton(props: { readonly host?: HostProps | undefined }): JSX.Element {
  const root = hostAttrs("AiCreatorEditorButton", undefined, () => props.host);
  return (
    <span {...root}>
      <button class={styles["button"]} type="button">
        <span class={styles["icon"]}>
          <Sparkle />
        </span>{" "}
        {STR_AI_CREATOR}
      </button>
    </span>
  );
}
