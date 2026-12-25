// The popup page of a list of sounds: background music or feedback effects
// (elements/src/entry/asset/edit/sidebar/settings/jig-audio/jig-audio-body.ts). Consumers: jig-settings-background.tsx
// and jig-settings-feedback.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import { PopupBody } from "../../../../../../../ui/popup-body/popup-body";
import styles from "./jig-audio-body.module.css";

export type JigAudioBodyKind = "background" | "feedback";

const STR_HEADER: Readonly<Record<JigAudioBodyKind, string>> = {
  background: "Add Background Music",
  feedback: "Feedback Effects",
};

export interface JigAudioBodyProps {
  /** Default "background". */
  readonly kind?: JigAudioBodyKind | undefined;
  readonly back?: JSX.Element;
  readonly close?: JSX.Element;
  readonly correctMistake?: JSX.Element;
  readonly search?: JSX.Element;
  readonly addCustom?: JSX.Element;
  readonly lines?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function JigAudioBody(props: JigAudioBodyProps): JSX.Element {
  const kind = () => props.kind ?? "background";
  const root = hostAttrs("JigAudioBody", styles["host"], () => props.host);
  return (
    <span {...root} data-kind={kind()}>
      <PopupBody
        host={{ class: styles["popup"] }}
        back={props.back}
        close={props.close}
        heading={<h2 data-slot="heading">{STR_HEADER[kind()]}</h2>}
        body={
          <div data-slot="body">
            <div class={styles["correctMistake"]}>{props.correctMistake}</div>
            <div class={styles["searchAndCustom"]}>
              {props.search}
              {props.addCustom}
            </div>
            <div data-shadow class={styles["lines"]}>{props.lines}</div>
          </div>
        }
      />
    </span>
  );
}
