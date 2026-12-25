// The YouTube link of a unit
// (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/add_unit_value/add_video).
// Consumer: ../add-unit-value.tsx. Cases: ../../unit-editor.test.tsx.
import type { JSX } from "@solidjs/web";
import type { YoutubeEmbed } from "../../../../../../../../contract/index";
import { onCapture } from "../../../../../../../../lib/listen";
import { newYoutubeEmbed } from "../../../../../../../../lib/module-body/design";
import { createMutable } from "../../../../../../../../lib/mutable";
import { YOUTUBE_URL } from "../../../../../../../../module/systems/stickers/embed/types/youtube";
import { InputWrapper } from "../../../../../../../../ui/input-wrapper/input-wrapper";
import type { UnitEditorState } from "../../state";
import { VideoThirdPartyInputCard } from "./video-third-party-input-card";

const STR_LABEL = "Add a YouTube link";

export interface AddVideoProps {
  /** Both read once. */
  readonly state: UnitEditorState;
  readonly video: YoutubeEmbed | null;
}

export function AddVideo(props: AddVideoProps): JSX.Element {
  const { state, video } = props;
  const hasError = createMutable(false);
  const loader = state.editor.deps.createLoader();
  const read = (text: string): void => {
    const url = YOUTUBE_URL.tryParse(text);
    hasError.set(!url.ok);
    if (url.ok) loader.load(async () => state.value.set({ kind: "video", video: newYoutubeEmbed(url.value) }));
  };
  return (
    <VideoThirdPartyInputCard>
      <InputWrapper label={STR_LABEL} error={hasError.signal()} host={{ "data-slot": "input" }}>
        <input data-testid="unitEditor.video" value={video?.url ?? ""} ref={(input) => onCapture("input", () => read(input.value))(input)} />
      </InputWrapper>
    </VideoThirdPartyInputCard>
  );
}
