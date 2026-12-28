// The frame of the AI Creator's panel in the main area of the JIG editor: the chat, with the brief beside it when there is one, or one card
// (elements/src/entry/asset/ai-creator/panel.ts). Consumer: ai-panel.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../../ui/host";
import styles from "./panel-frame.module.css";

export interface PanelFrameProps {
  /** One card instead of two. */
  readonly single?: boolean;
  readonly children: JSX.Element;
}

export function PanelFrame(props: PanelFrameProps): JSX.Element {
  const root = hostAttrs("AiCreatorPanel", styles["host"], () => undefined);
  return (
    <span {...root} data-single={props.single === true ? "" : undefined}>
      {props.children}
    </span>
  );
}
