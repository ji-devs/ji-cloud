// The studio's card of the AI Creator (elements/src/entry/asset/ai-creator/entry-points.ts:65-159, StudioCard). A click
// anywhere on it opens the AI Creator, except on the way to the gallery.
// Consumer: studio.tsx. Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import { Sparkle } from "../../../../ui/ai-creator/sparkle";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../ui/host";
import styles from "./ai-creator-card.module.css";
import studio from "./studio.module.css";

const STR_NEW = "NEW";
const STR_AI_CREATOR = "AI Creator";
const STR_GALLERY = "My AI Creations";
const STR_TAGLINE = "Describe what you need and get a ready-to-edit JIG in seconds.";

export interface AiCreatorCardProps {
  readonly onOpen: () => void;
  readonly onGallery: () => void;
}

export function AiCreatorCard(props: AiCreatorCardProps): JSX.Element {
  const root = hostAttrs("AiCreatorStudioCard", styles["host"], () => ({ class: studio["galleryLink"], "data-testid": "aiBoundary.studioCard" }));
  return (
    <span {...root}>
      <span class={styles["tab"]}>{STR_NEW}</span>
      <div class={[studio["galleryCard"], styles["card"]]} onClick={() => props.onOpen()}>
        <div class={styles["tile"]}>
          <Sparkle />
        </div>
        <ButtonRect color="red" kind="filled" size="regular">
          {STR_AI_CREATOR}
        </ButtonRect>
        <ButtonRect
          color="blue"
          kind="text"
          size="regular"
          host={{
            onClick: (event) => {
              event.stopPropagation();
              props.onGallery();
            },
          }}
        >
          {STR_GALLERY}
        </ButtonRect>
        <p class={studio["instruction"]}>{STR_TAGLINE}</p>
      </div>
    </span>
  );
}
