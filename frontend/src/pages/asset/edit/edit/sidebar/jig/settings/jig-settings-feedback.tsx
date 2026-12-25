// The settings page of the sounds for a correct answer and a mistake
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/settings/dom/feedback.rs). Consumer: jig-settings.tsx.
import type { JSX } from "@solidjs/web";
import { audioDisplayNameNegative, audioDisplayNamePositive } from "../../../../../../../lib/asset";
import { onCapture } from "../../../../../../../lib/listen";
import {
  AUDIO_FEEDBACK_NEGATIVE,
  AUDIO_FEEDBACK_POSITIVE,
  audioPathNegative,
  audioPathPositive,
} from "../../../../../../../lib/audio/index";
import { JigAudioBody } from "./jig-audio-body";
import { JigAudioLines, type SoundOption } from "./jig-audio-lines";
import { settingsNavigation } from "./settings-navigation";
import { toggleFeedback, type FeedbackTab, type JigSettings } from "./state";

const STR_CORRECT = "Correct answer";
const STR_MISTAKE = "Mistake";

export interface JigSettingsFeedbackProps {
  /** Read once, like `tab`: the other tab is another popup value, which builds the page again. */
  readonly settings: JigSettings;
  readonly tab: FeedbackTab;
}

function soundOptions(settings: JigSettings, tab: FeedbackTab): readonly SoundOption[] {
  const { feedbackPositive, feedbackNegative } = settings.jig;
  if (tab === "Positive") {
    return AUDIO_FEEDBACK_POSITIVE.map((feedback) => ({
      label: audioDisplayNamePositive(feedback),
      path: audioPathPositive(feedback),
      checked: () => feedbackPositive.signal().has(feedback),
      onClick: () => toggleFeedback(settings, feedbackPositive, feedback),
    }));
  }
  return AUDIO_FEEDBACK_NEGATIVE.map((feedback) => ({
    label: audioDisplayNameNegative(feedback),
    path: audioPathNegative(feedback),
    checked: () => feedbackNegative.signal().has(feedback),
    onClick: () => toggleFeedback(settings, feedbackNegative, feedback),
  }));
}

export function JigSettingsFeedback(props: JigSettingsFeedbackProps): JSX.Element {
  const { settings, tab } = props;
  const navigation = settingsNavigation(settings);
  const tabLabel = (target: FeedbackTab, label: string): JSX.Element => (
    <label data-slot="correct-mistake">
      <input
        name="correct-mistake"
        type="radio"
        checked={tab === target}
        ref={onCapture("input", () => settings.activePopup.set({ kind: "Feedback", tab: target }))}
      />
      {label}
    </label>
  );
  return (
    <JigAudioBody
      host={{ "data-slot": "overlay" }}
      kind="feedback"
      correctMistake={
        <>
          {tabLabel("Positive", STR_CORRECT)}
          {tabLabel("Negative", STR_MISTAKE)}
        </>
      }
      back={navigation.back()}
      close={navigation.close()}
      lines={<JigAudioLines options={soundOptions(settings, tab)} />}
    />
  );
}
