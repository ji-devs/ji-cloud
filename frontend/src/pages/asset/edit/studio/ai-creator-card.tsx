// The studio's card of the AI Creator (elements/src/entry/asset/ai-creator/entry-points.ts:65-159, StudioCard). A click
// anywhere on it opens the AI Creator, except on the way to the gallery.
// Consumer: studio.tsx. Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import { Sparkle } from "../../../../ui/ai-creator/sparkle";
import { hostAttrs } from "../../../../ui/host";
import vars from "../edit/assess-review/ai-creator.module.css";
import styles from "./ai-creator-card.module.css";

const STR_NEW = "NEW";
const STR_AI_CREATOR = "AI Creator";
const STR_GALLERY = "My AI creations";
const STR_TAGLINE = "Describe what you need and get a ready-to-edit JIG in seconds.";

export interface AiCreatorCardProps {
  readonly onOpen: () => void;
  readonly onGallery: () => void;
}

export function AiCreatorCard(props: AiCreatorCardProps): JSX.Element {
  const root = hostAttrs("AiCreatorStudioCard", styles["host"], () => ({ class: vars["vars"], "data-testid": "aiBoundary.studioCard" }));
  return (
    <span {...root}>
      <span class={styles["tab"]}>{STR_NEW}</span>
      <div class={styles["card"]} onClick={() => props.onOpen()}>
        <div class={styles["tile"]}>
          <Sparkle />
        </div>
        <button type="button" class={styles["pill"]}>
          {STR_AI_CREATOR}
        </button>
        <button
          type="button"
          class={styles["link"]}
          onClick={(event) => {
            event.stopPropagation();
            props.onGallery();
          }}
        >
          {STR_GALLERY}
        </button>
        <p class={styles["tagline"]}>{STR_TAGLINE}</p>
      </div>
    </span>
  );
}
