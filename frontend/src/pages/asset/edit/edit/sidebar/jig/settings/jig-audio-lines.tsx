// The list of sounds of a settings page, each with a checkbox and a play button
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/settings/dom/{background,feedback}.rs, *_line).
// Consumers: jig-settings-background.tsx, jig-settings-feedback.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { AudioPath } from "../../../../../../../lib/audio/index";
import { onCapture } from "../../../../../../../lib/listen";
import { routedOnCleanup } from "../../../../../../../lib/routed";
import { createAudioPreview } from "./audio-preview";
import { JigAudioLine } from "./jig-audio-line";
import { JigAudioPlayPause } from "./jig-audio-play-pause";

export interface SoundOption {
  readonly label: string;
  readonly path: AudioPath;
  readonly checked: () => boolean;
  /** The checkbox's change event. */
  readonly onChange?: (checked: boolean) => void;
  /** The checkbox's click event. */
  readonly onClick?: () => void;
}

export interface JigAudioLinesProps {
  readonly options: readonly SoundOption[];
}

export function JigAudioLines(props: JigAudioLinesProps): JSX.Element {
  const preview = createAudioPreview();
  routedOnCleanup(preview.stop);
  return (
    <For each={props.options}>
      {(option, index) => {
        const playing = () => preview.index.signal() === index();
        return (
          <JigAudioLine
            host={{ "data-slot": "lines" }}
            label={option.label}
            playing={playing()}
            checkbox={
              <input
                data-slot="checkbox"
                type="checkbox"
                checked={option.checked()}
                ref={(input) => {
                  onCapture("change", () => option.onChange?.(input.checked))(input);
                  onCapture("click", () => option.onClick?.())(input);
                }}
              />
            }
            playPause={
              <JigAudioPlayPause
                mode={playing() ? "pause" : "play"}
                host={{ "data-slot": "play-pause", ref: onCapture("click", () => preview.toggle(index(), option.path)) }}
              />
            }
          />
        );
      }}
    </For>
  );
}
