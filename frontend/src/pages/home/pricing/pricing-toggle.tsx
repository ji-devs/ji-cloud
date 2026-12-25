// The switch between paying by the month and by the year (elements/src/entry/home/pricing/toggle.ts).
// Consumers: pricing. Cases: pricing.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import type { Interval } from "./prices";
import styles from "./pricing-toggle.module.css";

const STR_MONTHLY = "Monthly";
const STR_ANNUAL = "Annual";
const STR_EXTRA_SAVING = "Extra Saving";

export interface PricingToggleProps {
  value: Interval;
  /** Every click, also one on the interval that is chosen. */
  onChange: (value: Interval) => void;
  host?: HostProps | undefined;
}

export function PricingToggle(props: PricingToggleProps): JSX.Element {
  const root = hostAttrs("PricingToggle", styles["host"], () => props.host);
  return (
    <span {...root} data-value={props.value}>
      <div class={[styles["label"], styles["monthly"]]} onClick={() => props.onChange("monthly")}>
        {STR_MONTHLY}
      </div>
      <div class={styles["toggle"]} data-slot="toggle" onClick={() => props.onChange(props.value === "annually" ? "monthly" : "annually")}>
        <div class={styles["track"]} />
        <div class={styles["dot"]} data-slot="dot" />
      </div>
      <div class={[styles["label"], styles["annually"]]} onClick={() => props.onChange("annually")}>
        {STR_ANNUAL} <span class={styles["annualTag"]}>{STR_EXTRA_SAVING}</span>
      </div>
    </span>
  );
}
