// What was spent in the last 24 hours, of what may be, and the way to the page that sets it.
//
// Consumers: custom-activities/daily-limits, image-generation. Cases: their tests.
import type { JSX } from "@solidjs/web";
import { dollars } from "./image-generation/models";
import { RouteLink } from "./route-link";
import page from "./search-settings/search-settings.module.css";

const strSpent = (spent: string, most: string): string => `Spent in the last 24 hours: about ${spent} of ${most}.`;
const STR_CHANGE = "Change the limits";

export function SpentToday(props: { readonly microUsd: number; readonly mostDollars: number }): JSX.Element {
  return (
    <p class={page["text"]}>
      {strSpent(dollars(props.microUsd), dollars(props.mostDollars * 1_000_000))} <RouteLink route="Limits">{STR_CHANGE}</RouteLink>
    </p>
  );
}
