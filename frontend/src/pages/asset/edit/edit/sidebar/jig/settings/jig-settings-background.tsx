// The settings page of the background music
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/settings/dom/background.rs). Consumer: jig-settings.tsx.
import type { JSX } from "@solidjs/web";
import type { AudioBackground } from "../../../../../../../contract/index";
import { audioDisplayNameBackground } from "../../../../../../../lib/asset";
import { audioPathBackground } from "../../../../../../../lib/audio/index";
import { JigAudioBody } from "./jig-audio-body";
import { JigAudioLines } from "./jig-audio-lines";
import { settingsNavigation } from "./settings-navigation";
import { onBackgroundAudioChange, type JigSettings } from "./state";

/** AudioBackground::variants: all but the legacy ones (shared/rust/src/domain/jig.rs:335-355). */
export const AUDIO_BACKGROUNDS: readonly AudioBackground[] = [
  "funForKids", "dancingHappy", "jigzi1", "jigzi2", "jigzi3", "awestruck", "bayBounce", "calmAndReflective",
  "dayWithoutRain", "destinationFreedom", "futureMemories", "happyInstrumental", "happyWhistle", "kidsInstrumental",
  "partyKids", "rhythmKids", "sunKissed",
];

export interface JigSettingsBackgroundProps {
  /** Read once. */
  readonly settings: JigSettings;
}

export function JigSettingsBackground(props: JigSettingsBackgroundProps): JSX.Element {
  const { settings } = props;
  const navigation = settingsNavigation(settings);
  // An old JIG can have music that is no longer offered: it is listed only there.
  const saved = settings.jig.audioBackground.get();
  const backgrounds = saved === null || AUDIO_BACKGROUNDS.includes(saved) ? AUDIO_BACKGROUNDS : [saved, ...AUDIO_BACKGROUNDS];
  const options = backgrounds.map((background) => ({
    label: audioDisplayNameBackground(background),
    path: audioPathBackground(background),
    checked: () => settings.jig.audioBackground.signal() === background,
    onChange: (checked: boolean) => onBackgroundAudioChange(settings, checked, background),
  }));
  return (
    <JigAudioBody
      host={{ "data-slot": "overlay" }}
      kind="background"
      back={navigation.back()}
      close={navigation.close()}
      lines={<JigAudioLines options={options} />}
    />
  );
}
