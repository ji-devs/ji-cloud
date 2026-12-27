// The settings page of the background music
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/settings/dom/background.rs). Consumer: jig-settings.tsx.
import type { JSX } from "@solidjs/web";
import type { AudioBackground } from "../../../../../../../contract/index";
import { audioDisplayNameBackground } from "../../../../../../../lib/asset";
import { AUDIO_BACKGROUNDS } from "../../../../../../../lib/audio/backgrounds";
import { audioPathBackground } from "../../../../../../../lib/audio/index";
import { JigAudioBody } from "./jig-audio-body";
import { JigAudioLines } from "./jig-audio-lines";
import { settingsNavigation } from "./settings-navigation";
import { onBackgroundAudioChange, type JigSettings } from "./state";

export interface JigSettingsBackgroundProps {
  /** Read once. */
  readonly settings: JigSettings;
}

export function JigSettingsBackground(props: JigSettingsBackgroundProps): JSX.Element {
  const { settings } = props;
  const navigation = settingsNavigation(settings);
  // An old JIG can have music that is no longer offered: it is listed only there.
  const saved = settings.jig.audioBackground.get();
  const offered: readonly AudioBackground[] = AUDIO_BACKGROUNDS;
  const backgrounds = saved === null || offered.includes(saved) ? offered : [saved, ...offered];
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
