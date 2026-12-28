// A sticker's picture (frontend/apps/crates/components/src/kidzone/student_jig.rs:43-49).
// Consumers: feedback-contents, pages/classroom/kidzones. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import type { FeedbackSticker } from "../../contract/index";
import { stickerUrl } from "./art";

export interface StickerPictureProps {
  sticker: FeedbackSticker;
  /** What it is when there are no words next to it, else "". */
  alt: string;
}

export function StickerPicture(props: StickerPictureProps): JSX.Element {
  return <img alt={props.alt} src={stickerUrl(props.sticker)} />;
}
