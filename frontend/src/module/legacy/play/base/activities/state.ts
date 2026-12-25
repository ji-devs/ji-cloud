// The activity of a slide (entry/module/legacy/play/src/base/activities/dom.rs). Consumers: ../base.tsx, activities.tsx,
// ../base.tsx (checkActivity). Cases: ../base.test.tsx.
import type { Activity as RawActivity } from "../../../../../contract/index";
import { allowStageClick } from "../actions";
import type { Base } from "../state";
import { createAskQuestions, type AskQuestions } from "./ask-questions/state";
import { createPuzzle, type Puzzle } from "./puzzle/state";
import { createSaySomething } from "./say-something/state";
import { createSoundboard, type Soundboard } from "./soundboard/state";
import { checkTalkType, createTalkType, type TalkType } from "./talk-type/state";
import { checkVideo, createVideo, type Video } from "./video/state";

export type Activity =
  /** The stickers are all there is to click. */
  | { readonly kind: "none" }
  | { readonly kind: "askQuestions"; readonly state: AskQuestions }
  | { readonly kind: "saySomething" }
  | { readonly kind: "soundboard"; readonly state: Soundboard }
  | { readonly kind: "video"; readonly state: Video }
  | { readonly kind: "puzzle"; readonly state: Puzzle }
  | { readonly kind: "talkType"; readonly state: TalkType };

/** Adds the activity's start listener. Without an activity the stickers take clicks at once, also before the start. */
export function createActivity(base: Base): Activity {
  const raw = base.slide.activity;
  if (raw === undefined || ("ask_questions" in raw && raw.ask_questions.items.length === 0)) {
    allowStageClick(base);
    return { kind: "none" };
  }
  if ("ask_questions" in raw) return { kind: "askQuestions", state: createAskQuestions(base, raw.ask_questions) };
  if ("soundboard" in raw) return { kind: "soundboard", state: createSoundboard(base, raw.soundboard) };
  if ("video" in raw) return { kind: "video", state: createVideo(base, raw.video) };
  if ("puzzle" in raw) return { kind: "puzzle", state: createPuzzle(base, raw.puzzle) };
  if ("talk_type" in raw) return { kind: "talkType", state: createTalkType(base, raw.talk_type) };
  createSaySomething(base, raw.say_something);
  return { kind: "saySomething" };
}

/** What makes the activity a crash while the slide is made. */
export function checkActivity(raw: RawActivity): void {
  if ("talk_type" in raw) checkTalkType(raw.talk_type);
  if ("video" in raw) checkVideo(raw.video);
}
