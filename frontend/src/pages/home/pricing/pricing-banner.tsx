// The title of the pricing page over its tabs (elements/src/entry/home/pricing/banner.ts).
// Consumers: pricing. Cases: pricing.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import styles from "./pricing-banner.module.css";

const STR_TITLE = "Jigzi plans";

export interface PricingBannerProps {
  /** Buttons that carry `data-slot="tab"`, the open one also `data-active`. */
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function PricingBanner(props: PricingBannerProps): JSX.Element {
  const root = hostAttrs("PricingBanner", styles["host"], () => props.host);
  return (
    <span {...root}>
      <h1 class={styles["title"]}>{STR_TITLE}</h1>
      <div class={styles["tabs"]}>{props.children}</div>
    </span>
  );
}
