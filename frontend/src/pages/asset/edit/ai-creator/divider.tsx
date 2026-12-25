// A date between the messages (elements/src/entry/asset/ai-creator/chat.ts:438-470). Consumer: chat-entry.tsx.
// Cases: chat-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs } from "../../../../ui/host";
import styles from "./divider.module.css";

export function Divider(props: { readonly label: string }): JSX.Element {
  const root = hostAttrs("AiCreatorDivider", styles["host"], () => ({ "data-slot": "messages" }));
  return <span {...root}>{props.label}</span>;
}
