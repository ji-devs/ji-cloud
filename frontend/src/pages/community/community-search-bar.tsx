// The search field and its round button (elements/src/entry/community/search-bar.ts). Consumers: router.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../ui/host";
import styles from "./community-search-bar.module.css";

export interface CommunitySearchBarProps {
  searchInput?: JSX.Element;
  searchButton?: JSX.Element;
  host?: HostProps | undefined;
}

export function CommunitySearchBar(props: CommunitySearchBarProps): JSX.Element {
  const root = hostAttrs("CommunitySearchBar", styles["host"], () => props.host);
  return (
    <span {...root}>
      {props.searchInput}
      {props.searchButton}
    </span>
  );
}
