// A sticker or a comment for a student's JIG, below what was said before
// (frontend/apps/crates/entry/classroom/src/kidzones/creations.rs:510-601).
//
// Consumers: window-frame. Cases: windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { ClassId, FeedbackSticker, StudentJigFeedback } from "../../../../contract/index";
import { MAX_FEEDBACK_CHARS } from "../../../../lib/classmate";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { FeedbackContents } from "../../../../ui/kidzone/feedback-contents";
import { FEEDBACK_STICKERS, stickerLabel } from "../../../../ui/kidzone/feedback";
import { StickerPicture } from "../../../../ui/kidzone/sticker-picture";
import { typedText } from "../../../../ui/kidzone/typed-text";
import { deleteFeedback, sendFeedback } from "../creation-actions";
import styles from "../kidzones.module.css";
import { CancelButton } from "../parts/cancel-button";
import { Icon } from "../parts/icon";
import type { FeedbackForm, KidZonesState } from "../state";

const STR_BY = " by ";
const STR_SO_FAR = "Feedback so far";
const STR_DELETE = "Delete this feedback";
const STR_STICKERS = "Stickers";
const STR_COMMENT = "Comment";
const STR_CANCEL = "Cancel";
const STR_SEND = "Send feedback";

export interface FeedbackWindowProps {
  state: KidZonesState;
  classId: ClassId;
  form: FeedbackForm;
}

export function FeedbackWindow(props: FeedbackWindowProps): JSX.Element {
  const { state, classId, form } = props;
  let area: HTMLTextAreaElement | undefined;
  // Boxed: drawn again with every new list of creations.
  const earlier = routedMemo(() => {
    const creations = state.creations.signal();
    const feedback = creations.kind === "Ready" ? creations.value.find((creation) => creation.id === form.creation)?.feedback : undefined;
    return feedback === undefined || feedback.length === 0 ? undefined : { feedback };
  });
  const toggle = (sticker: FeedbackSticker): void => {
    form.sticker.set(form.sticker.get() === sticker ? null : sticker);
    form.error.set(undefined);
  };
  const type = (): void => {
    form.comment.set(typedText(area));
    form.error.set(undefined);
  };
  return (
    <div class={styles["feedback"]}>
      <p>
        <bdi>{form.title}</bdi>
        {STR_BY}
        <bdi>{form.student}</bdi>
      </p>
      <Show when={emitted(earlier)} keyed>
        {({ feedback }) => (
          <ul aria-label={STR_SO_FAR}>
            <For each={feedback}>{(given) => <Given {...props} given={given} />}</For>
          </ul>
        )}
      </Show>
      <div class={styles["stickers"]} role="group" aria-label={STR_STICKERS}>
        <For each={FEEDBACK_STICKERS}>
          {(sticker) => (
            <button type="button" aria-pressed={form.sticker.signal() === sticker ? "true" : "false"} ref={onCapture("click", () => toggle(sticker))}>
              <StickerPicture sticker={sticker} alt="" />
              <span>{stickerLabel(sticker)}</span>
            </button>
          )}
        </For>
      </div>
      <label class={styles["field"]}>
        {STR_COMMENT}
        <textarea
          rows={3}
          dir="auto"
          maxlength={MAX_FEEDBACK_CHARS}
          ref={[
            (element: HTMLTextAreaElement) => {
              area = element;
            },
            onCapture("input", type),
          ]}
        />
      </label>
      <p class={styles["error"]} role="alert">
        {form.error.signal() ?? ""}
      </p>
      <div class={styles["actions"]}>
        <CancelButton state={state} label={STR_CANCEL} />
        <button class={styles["button"]} type="button" disabled={state.busy.signal()} ref={onCapture("click", () => sendFeedback(state, classId, form))}>
          {STR_SEND}
        </button>
      </div>
    </div>
  );
}

function Given(props: FeedbackWindowProps & { given: StudentJigFeedback }): JSX.Element {
  const { state, classId, form, given } = props;
  return (
    <li>
      <FeedbackContents feedback={given} />
      <button
        class={[styles["remove"], styles["danger"]]}
        type="button"
        aria-label={STR_DELETE}
        disabled={state.busy.signal()}
        ref={onCapture("click", () => deleteFeedback(state, classId, form.creation, given.id))}
      >
        <Icon name="fa-light fa-trash-can" />
      </button>
    </li>
  );
}
