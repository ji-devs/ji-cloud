// What the teacher said: the sticker, with the comment or the sticker's name next to it
// (frontend/apps/crates/components/src/kidzone/student_jig.rs:59-76). The list row around it and its styles are the page's.
// Consumers: pages/kids, pages/classroom/kidzones. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { StudentJigFeedback } from "../../contract/index";
import { feedbackWords, stickerLabel } from "./feedback";
import { StickerPicture } from "./sticker-picture";

export interface FeedbackContentsProps {
  feedback: StudentJigFeedback;
}

export function FeedbackContents(props: FeedbackContentsProps): JSX.Element {
  return (
    <>
      <Show when={props.feedback.sticker}>
        {(sticker) => <StickerPicture sticker={sticker()} alt={props.feedback.comment === "" ? "" : stickerLabel(sticker())} />}
      </Show>
      <span dir="auto">{feedbackWords(props.feedback)}</span>
    </>
  );
}
