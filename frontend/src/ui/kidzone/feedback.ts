// What a teacher said about a student's JIG, in words (frontend/apps/crates/components/src/kidzone/student_jig.rs:47-57,
// shared/rust/src/domain/student.rs:231-253).
//
// Consumers: ui/kidzone, pages/kids, pages/classroom/kidzones. Cases: kidzone.test.tsx.
import type { FeedbackSticker, StudentJigFeedback } from "../../contract/index";

/** FeedbackSticker::ALL: every sticker, in the order they are shown. */
export const FEEDBACK_STICKERS: readonly FeedbackSticker[] = ["loveIt", "starWork", "correct", "goodJob", "bravo", "keepWorking"];

const STICKER_LABELS: Readonly<Record<FeedbackSticker, string>> = {
  loveIt: "Love it",
  starWork: "Star work",
  correct: "Correct",
  goodJob: "Good job",
  bravo: "Bravo",
  keepWorking: "Keep working on it",
};

/** FeedbackSticker::label. */
export function stickerLabel(sticker: FeedbackSticker): string {
  return STICKER_LABELS[sticker];
}

/** The comment, or the sticker's name when there is none. */
export function feedbackWords(feedback: Pick<StudentJigFeedback, "comment" | "sticker">): string {
  if (feedback.comment !== "") return feedback.comment;
  return feedback.sticker === null ? "" : stickerLabel(feedback.sticker);
}
