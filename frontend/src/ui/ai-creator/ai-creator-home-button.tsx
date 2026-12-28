// The way to the AI Creator under the search bar of the home page (elements/src/entry/asset/ai-creator/entry-points.ts,
// HomeButton). Consumers: home. Cases: ai-creator.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./ai-creator-home-button.module.css";
import { Sparkle } from "./sparkle";

const STR_AI_CREATOR = "AI Creator";
const STR_NEW = "NEW";
const STR_TAGLINE = "Describe what you need and get a ready-to-edit JIG in seconds";

export interface AiCreatorHomeButtonProps {
  onOpen: () => void;
  host?: HostProps | undefined;
}

export function AiCreatorHomeButton(props: AiCreatorHomeButtonProps): JSX.Element {
  const root = hostAttrs("AiCreatorHomeButton", styles["host"], () => props.host);
  return (
    <span {...root}>
      <button class={styles["button"]} type="button" onClick={() => props.onOpen()}>
        <span class={styles["icon"]}>
          <Sparkle />
        </span>{" "}
        {STR_AI_CREATOR} <span class={styles["new"]}>{STR_NEW}</span>
      </button>
      <p class={styles["tagline"]}>{STR_TAGLINE}</p>
    </span>
  );
}
