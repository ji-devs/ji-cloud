// The questions about the plans, each opening to its answer (elements/src/entry/home/pricing/faq.ts).
// Consumers: pricing. Cases: pricing.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { FAQ_ITEMS } from "./faq-items";
import styles from "./pricing-faq.module.css";

const STR_TITLE = "FAQs";

export interface PricingFaqProps {
  host?: HostProps | undefined;
}

export function PricingFaq(props: PricingFaqProps): JSX.Element {
  const root = hostAttrs("PricingFaq", styles["host"], () => props.host);
  return (
    <span {...root}>
      <h2 class={styles["title"]}>{STR_TITLE}</h2>
      <For each={FAQ_ITEMS}>
        {({ question, answer }) => (
          <details class={styles["item"]}>
            <summary class={styles["question"]}>
              <FaIcon icon="fa-regular fa-angle-right" host={{ class: styles["icon"] }} />
              {question}
            </summary>
            <For each={answer}>{(paragraph) => <p class={styles["answer"]}>{boldParts(paragraph)}</p>}</For>
          </details>
        )}
      </For>
    </span>
  );
}

function boldParts(text: string): JSX.Element {
  return text.split("**").map((part, at) => (at % 2 === 1 ? <strong>{part}</strong> : part));
}
