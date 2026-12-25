// The clip of a YouTube video: a checkbox, and the start and end times while it is checked.
//
// Owns: render_youtube_specific_options (components/src/module/_groups/design/edit/embed/select/embeds/youtube.rs:49-118).
// Consumers: ../select.tsx. Cases: ../select.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import type { Mutable } from "../../../../../../../lib/mutable";
import { InputCheckbox } from "../../../../../../../ui/input-checkbox/input-checkbox";
import { InputMinutesSeconds } from "../../../../../../../ui/input-minutes-seconds/input-minutes-seconds";
import { InputWrapper } from "../../../../../../../ui/input-wrapper/input-wrapper";
import type { PartialVideoEmbed } from "../../../../../../systems/stickers/embed/types/video";
import { setClip, setTime } from "../actions";
import styles from "../select.module.css";
import type { EmbedSelectState } from "../state";

export interface YoutubeOptionsProps<T> {
  /** Everything here is read once. */
  state: EmbedSelectState<T>;
  youtube: PartialVideoEmbed;
}

/** While the link is wrong the checkbox is gone, but the times of a clip stay. */
export function YoutubeOptions<T>(props: YoutubeOptionsProps<T>): JSX.Element {
  const { state, youtube } = untrack(() => ({ ...props }));
  const time = (label: string, testId: string, at: Mutable<number | null>): JSX.Element => (
    <InputWrapper label={label} host={{ class: styles["inputWrapper"] }}>
      <InputMinutesSeconds value={at.signal()} onInputNumber={({ value }) => setTime(state, at, value)} host={{ "data-testid": testId }} />
    </InputWrapper>
  );
  return (
    <div>
      <Show when={youtube.url.signal() !== null}>
        <InputCheckbox label="Clip video" checked={youtube.clip.signal()} onToggle={({ value }) => setClip(state, youtube, value)} host={{ "data-testid": "embedSelect.clip" }} />
      </Show>
      <Show when={youtube.clip.signal()}>
        {time("Start time", "embedSelect.start", youtube.startAt)}
        {time("End time", "embedSelect.end", youtube.endAt)}
      </Show>
    </div>
  );
}
