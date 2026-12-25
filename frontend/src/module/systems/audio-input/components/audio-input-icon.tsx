// The picture in the audio input: a microphone, or a check when there is an audio.
//
// Owns: the old element audio-input-icon (elements/src/module/_common/edit/widgets/audio-input/audio-input-icon.ts).
// Consumer: main-content.tsx. Cases: audio-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";

export type AudioInputIconKind = "record" | "success" | "upload";

export function AudioInputIcon(props: { kind?: AudioInputIconKind; host?: HostProps }): JSX.Element {
  const root = hostAttrs("AudioInputIcon", undefined, () => props.host);
  return (
    <span {...root}>
      <ImgUi path={`module/_common/edit/widgets/sidebar/audio-input/icon-${props.kind ?? "record"}.svg`} />
    </span>
  );
}
