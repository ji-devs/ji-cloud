// One category on the back of a card (elements/src/entry/home/home/search-results/search-result-category.ts).
// Consumers: flippable-asset-card. Cases: flippable-asset-card.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import styles from "./home-search-result-category.module.css";

export interface HomeSearchResultCategoryProps {
  label: string;
  host?: HostProps | undefined;
}

export function HomeSearchResultCategory(props: HomeSearchResultCategoryProps): JSX.Element {
  const root = hostAttrs("HomeSearchResultCategory", styles["host"], () => props.host);
  return <span {...root}>{props.label}</span>;
}
