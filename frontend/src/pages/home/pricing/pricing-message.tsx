// A figure that says something in a speech bubble (elements/src/entry/home/pricing/message.ts).
// Consumers: individual-plans, school-plans. Cases: pricing.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./pricing-message.module.css";

export interface PricingMessageProps {
  /** The CSS color of the bubble. */
  color: string;
  title: string;
  message: string;
  host?: HostProps | undefined;
}

export function PricingMessage(props: PricingMessageProps): JSX.Element {
  const root = hostAttrs("PricingMessage", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span class={styles["talk"]} data-slot="talk" style={{ "--bubble-color": props.color }}>
        <h5 class={styles["title"]}>{props.title}</h5>
        <p class={styles["message"]}>{props.message}</p>
      </span>
      <ImgUi path="entry/home/pricing/jigling.png" host={{ class: styles["image"] }} />
    </span>
  );
}
