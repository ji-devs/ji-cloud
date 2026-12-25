// One line of the settings step: a question on the left, its buttons on the right.
//
// Owns: elements/src/module/_common/edit/widgets/settings/line.ts. Consumers: settings.tsx. Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import type { LineKind } from "./line/state";
import styles from "./module-settings-line.module.css";

const STR_LABEL: Record<LineKind, string> = {
  "card-view": "How should your cards be displayed?",
  "game-display": "How should your cards be displayed?",
  rounds: "How many pages should student complete?",
  hint: "Highlight clickable areas:",
  next: "Student views this page until...",
  "time-limit": "Would you like to set a time limit?",
  attempts: "How many tries does the student get?",
  score: "Would you like to include score?",
  "video-play": "How to play your video:",
  "video-features": "Play features",
  ordering: "Would you like questions to be asked in order?",
};

export interface ModuleSettingsLineProps {
  /** Default "card-view". */
  readonly kind?: LineKind | undefined;
  /** Replaces the text of the kind when it is not empty. */
  readonly label?: string | undefined;
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function ModuleSettingsLine(props: ModuleSettingsLineProps): JSX.Element {
  const root = hostAttrs("ModuleSettingsLine", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["label"]}>{props.label || STR_LABEL[props.kind ?? "card-view"]}</div>
      <div class={styles["options"]}>{props.children}</div>
    </span>
  );
}
