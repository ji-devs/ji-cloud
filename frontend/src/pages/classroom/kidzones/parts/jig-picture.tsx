// The picture of a JIG, which plays it (frontend/apps/crates/entry/classroom/src/kidzones/give.rs:324-346).
// Consumers: given-section, give-window. Cases: ../kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import type { JigId, LiteModule } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import { ModuleThumbnail } from "../../../../ui/module-thumbnail/module-thumbnail";
import styles from "../kidzones.module.css";
import type { KidZonesState } from "../state";
import { Icon } from "./icon";

export interface JigPictureProps {
  state: KidZonesState;
  id: JigId;
  module: LiteModule | null | undefined;
  title: string;
}

export function JigPicture(props: JigPictureProps): JSX.Element {
  return (
    <button class={styles["thumbnail"]} type="button" aria-label={`Play ${props.title}`} ref={onCapture("click", () => props.state.playing.set(props.id))}>
      <ModuleThumbnail assetId={{ jigId: props.id }} module={props.module} fallback="Asset" draftOrLive="live" host={{ class: styles["thumbnailImage"] }} />
      <Icon name="fa-solid fa-play" class={styles["thumbnailIcon"]} />
    </button>
  );
}
