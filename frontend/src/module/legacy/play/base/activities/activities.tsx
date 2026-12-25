// Draws the activity of a slide (entry/module/legacy/play/src/base/activities/dom.rs).
// Consumers: ../base.tsx. Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { AskQuestionsView } from "./ask-questions/ask-questions";
import { PuzzleView } from "./puzzle/puzzle";
import { SaySomethingView } from "./say-something/say-something";
import { SoundboardView } from "./soundboard/soundboard";
import type { Activity } from "./state";
import { TalkTypeView } from "./talk-type/talk-type";
import { VideoView } from "./video/video";

export function ActivityView(props: { /** Read once. */ readonly activity: Activity }): JSX.Element {
  const activity = untrack(() => props.activity);
  switch (activity.kind) {
    case "none":
      return <span />;
    case "askQuestions":
      return <AskQuestionsView state={activity.state} />;
    case "saySomething":
      return <SaySomethingView />;
    case "soundboard":
      return <SoundboardView state={activity.state} />;
    case "video":
      return <VideoView state={activity.state} />;
    case "puzzle":
      return <PuzzleView state={activity.state} />;
    case "talkType":
      return <TalkTypeView state={activity.state} />;
  }
}
