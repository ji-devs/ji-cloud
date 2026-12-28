// The data of one sidebar tab (components/src/tabs/state.rs). Consumers: the sidebars of every module editor and
// Tab (tab.tsx).
import type { TabKind } from "../menu-tab-title/menu-tab-title";

/** The Rust MenuTabKind in its kebab-case form; "dual-list" is a kind of its own that is shown as "text". */
export type MenuTabKind = Exclude<TabKind, ""> | "dual-list";

export interface MenuTabState {
  readonly kind: MenuTabKind;
  /** Whether the tab shows its icon only while another one is active. */
  readonly sizeable: boolean;
  /** May be a getter that reads signals. */
  readonly enabled: boolean;
  /** Reactive. */
  readonly active: () => boolean;
  readonly onClick: () => void;
}

/** MenuTab::new. */
export function createMenuTab(tab: MenuTabState): MenuTabState {
  return tab;
}

/** MenuTabKind's Display (strum kebab-case). */
export function menuTabKindToString(kind: MenuTabKind): Exclude<TabKind, ""> {
  return kind === "dual-list" ? "text" : kind;
}
