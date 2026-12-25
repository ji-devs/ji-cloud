// The number of teachers of a school and what that costs (elements/src/entry/home/pricing/school-pricing.ts).
//
// Consumers: school-plans. Cases: pricing.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { discounted, formatPrice, MOST_TEACHERS, SCHOOL_LEVELS } from "./prices";
import styles from "./pricing-school-pricing.module.css";

const STR_TITLE = "How many Teacher Pro accounts?";
const STR_UP_TO = "up to";
const STR_CONTACT = ["Contact us if you need more than ", String(MOST_TEACHERS), " accounts."];
const STR_NO_PAYMENT = "No payment details required";

export interface PricingSchoolPricingProps {
  /** Of SCHOOL_LEVELS. */
  selectedIndex: number;
  /** In cents, before the discount. */
  price: number;
  /** In percent; 0 for none. */
  discount: number;
  /** "Annually" or "Monthly". */
  interval: string;
  onSelect: (index: number) => void;
  /** Its root carries `data-slot="start-button"`. */
  startButton: JSX.Element;
  host?: HostProps | undefined;
}

export function PricingSchoolPricing(props: PricingSchoolPricingProps): JSX.Element {
  const root = hostAttrs("PricingSchoolPricing", styles["host"], () => props.host);
  return (
    <span {...root}>
      <h3 class={styles["title"]}>{STR_TITLE}</h3>
      <div class={styles["plansWrapper"]}>
        <div class={styles["optionsWrapper"]}>
          <div class={styles["indicatorWrapper"]}>
            <div class={styles["indicator"]} data-slot="indicator" style={{ transform: `translateX(${props.selectedIndex}00%)` }} />
          </div>
          <div class={styles["options"]}>
            <For each={SCHOOL_LEVELS}>
              {({ teachers }, at) => (
                <label class={styles["option"]}>
                  <span class={styles["labelTop"]}>{STR_UP_TO}</span>{" "}
                  <span class={[styles["count"], { [styles["selected"] ?? ""]: at() === props.selectedIndex }]}>{teachers}</span>{" "}
                  {/* Legacy behavior: none is checked at first, although one is highlighted (school-pricing.ts:186-206, PB-Q-home-32). */}
                  <input class={styles["input"]} name="count" type="radio" form="" data-shadow onChange={() => props.onSelect(at())} />
                </label>
              )}
            </For>
          </div>
        </div>
      </div>
      <div class={styles["contactLine"]}>
        <div>{STR_CONTACT}</div>
      </div>
      <div class={styles["priceLine"]}>
        <div class={styles["price"]} data-slot="price">
          {formatPrice(discounted(props.price, props.discount))}
        </div>
        <Show when={props.discount !== 0}>
          <div class={styles["discountWrapper"]}>
            <div class={styles["priceOriginal"]}>{formatPrice(props.price)}</div>
            <span class={styles["discountPercentage"]}>{`-${props.discount}%`}</span>
          </div>
        </Show>
      </div>
      <div class={styles["billingInterval"]}>{props.interval}</div>
      {props.startButton}
      <div class={styles["noPayment"]}>{STR_NO_PAYMENT}</div>
    </span>
  );
}
