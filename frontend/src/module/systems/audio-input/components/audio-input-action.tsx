// The main button of the audio input: record, stop, play or add a sound.
//
// Owns: the old element audio-input-action (elements/src/module/_common/edit/widgets/audio-input/audio-input-action.ts).
// Consumer: main-action.tsx. Cases: audio-input.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./audio-input-action.module.css";

export type AudioInputActionKind = "record" | "confirm" | "preview" | "play" | "stop" | "add-sound";

const STR_LABELS: Readonly<Record<AudioInputActionKind, string>> = {
  record: "Record",
  confirm: "Confirm",
  preview: "Preview",
  play: "Play",
  stop: "Stop",
  "add-sound": "Add sound",
};

export interface AudioInputActionProps {
  kind?: AudioInputActionKind;
  disabled?: boolean;
  host?: HostProps;
}

export function AudioInputAction(props: AudioInputActionProps): JSX.Element {
  const kind = (): AudioInputActionKind => props.kind ?? "record";
  const root = hostAttrs("AudioInputAction", styles["host"], () => props.host);
  return (
    <span {...root} data-disabled={props.disabled === true ? "" : undefined}>
      <button type="button" form="" class={styles["button"]} disabled={props.disabled ?? false}>
        {STR_LABELS[kind()]}
        <ImgUi
          path={`module/_common/edit/widgets/sidebar/audio-input/action-${kind()}${props.disabled === true ? "-disabled" : ""}.svg`}
          host={{ class: styles["icon"] }}
        />
      </button>
    </span>
  );
}
