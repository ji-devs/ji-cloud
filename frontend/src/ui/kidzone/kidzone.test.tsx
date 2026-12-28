// What a teacher said, the picture of an activity and the player of a student's JIG.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { StudentJigFeedback } from "../../contract/index";
import { component, get, mount, unmountAll } from "../overlay/testing";
import { ActivityPicture } from "./activity-picture";
import { stickerUrl } from "./art";
import { FEEDBACK_STICKERS, feedbackWords, stickerLabel } from "./feedback";
import { FeedbackContents } from "./feedback-contents";
import { StudentJigPlayer } from "./student-jig-player";

let urls = 0;
beforeEach(() => {
  URL.createObjectURL = () => `blob:${String((urls += 1))}`;
});
afterEach(unmountAll);

const say = (feedback: Partial<StudentJigFeedback>): StudentJigFeedback => ({ id: "00000000-0000-4000-8000-000000000001", sticker: null, comment: "", createdAt: "2026-12-01T10:00:00Z", ...feedback });

it("has the stickers in their order", () => {
  expect(FEEDBACK_STICKERS.map(stickerLabel)).toEqual(["Love it", "Star work", "Correct", "Good job", "Bravo", "Keep working on it"]);
});

it("says the sticker's name only without a comment", () => {
  expect([say({}), say({ sticker: "bravo" }), say({ sticker: "bravo", comment: " " }), say({ comment: "יפה" })].map(feedbackWords)).toEqual(["", "Bravo", " ", "יפה"]);
});

it.each([
  [say({ sticker: "loveIt" }), "", "Love it"],
  [say({ sticker: "keepWorking", comment: "Try\nagain" }), "Keep working on it", "Try\nagain"],
])("shows a sticker, described when a comment stands next to it (%#)", (feedback, alt, words) => {
  const { container } = mount(() => <FeedbackContents feedback={feedback} />);
  const image = get("img", HTMLImageElement);
  expect([image.alt, image.src, get("span", HTMLSpanElement).dir, container.textContent]).toEqual([alt, stickerUrl(feedback.sticker ?? "bravo"), "auto", words]);
});

it("shows a comment without a sticker alone", () => {
  const { container } = mount(() => <FeedbackContents feedback={say({ comment: "יפה מאוד" })} />);
  expect([container.querySelector("img"), container.textContent]).toEqual([null, "יפה מאוד"]);
});

it("shows an activity by its picture, hidden from screen readers", () => {
  mount(() => <ActivityPicture kind="CardQuiz" host={{ slot: "x" }} />);
  const host = component("ImgUi");
  expect([host.getAttribute("aria-hidden"), host.getAttribute("slot")]).toEqual(["true", "x"]);
  expect((host.querySelector("img") ?? host).getAttribute("src")).toMatch(/\/entry\/jig\/modules\/large\/card-quiz\.svg$/);
});

it("plays a student's JIG at the address the server signed, as a student", () => {
  const onClose = vi.fn();
  const id = "00000000-0000-4000-8000-000000000030";
  mount(() => <StudentJigPlayer id={id} playUrl={`https://sandbox.jigzi.org/asset/play/jig/${id}?draft_or_live=draft&is_student=true&sig=1#pass=P1`} onClose={onClose} />);
  expect(get("iframe", HTMLIFrameElement).getAttribute("src")).toMatch(new RegExp(`/asset/play/jig/${id}\\?draft_or_live=draft&is_student=true&sig=1#pass=P1$`));
  expect(document.body.textContent).not.toContain("Preview mode");
  get('[data-slot="close"]', HTMLElement).click();
  flush();
  expect(onClose).toHaveBeenCalledTimes(1);
});
