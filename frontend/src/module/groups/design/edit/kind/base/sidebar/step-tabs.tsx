// The tabs of a step's sidebar and the body of the open one.
//
// Owns: the menu-tabs, render_tab and the tab_kind future that every tabbed step of the design editors repeats
// (sidebar/step_*/dom.rs of the kinds, theme_background/custom_background/dom.rs).
// A click on the open tab leaves it as it is, with what was typed in it.
// Consumers: the steps of this directory, ../../../theme-background/custom-background, kinds/<kind>/edit/base/sidebar.
// Cases: step-tabs.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import type { Mutable } from "../../../../../../../lib/mutable";
import { emitted, routedEffect, routedMemo } from "../../../../../../../lib/routed";
import { MenuTabs } from "../../../../../../../ui/menu-tabs/menu-tabs";
import { createMenuTab, type MenuTabKind } from "../../../../../../../ui/tabs/state";
import { Tab } from "../../../../../../../ui/tabs/tab";
import { takeKeptTab } from "../../../../../../shell/edit/kept-tab";
import { ModuleSidebarBody } from "../../../../../../shell/edit/components/module-sidebar-body";

export interface StepTab {
  readonly kind: MenuTabKind;
}

export interface StepTabsProps<State extends StepTab> {
  /** The open tab. A new object is a new body. Read once, as are the next four. */
  readonly tab: Mutable<State>;
  /** The sidebar's tab_kind, which follows the open tab. */
  readonly tabKind: Mutable<MenuTabKind | undefined>;
  readonly kinds: readonly State["kind"][];
  /** Whether a closed tab shows only its icon. */
  readonly sizeable: boolean;
  /** The click on another tab: replaces the open one. */
  readonly onOpenTab: (kind: State["kind"]) => void;
  /** Inherited overflow, or the Hebrew helpers above a text would be cut off. Default false. */
  readonly inheritOverflow?: boolean;
  /** The body of the open tab. */
  readonly children: (tab: State) => JSX.Element;
}

export function StepTabs<State extends StepTab>(props: StepTabsProps<State>): JSX.Element {
  const { tab, tabKind, kinds, sizeable, onOpenTab, inheritOverflow } = untrack(() => ({ ...props }));
  const kept = takeKeptTab(kinds);
  if (kept !== undefined && kept !== tab.get().kind) onOpenTab(kept);
  const openKind = routedMemo((): MenuTabKind => tab.signal().kind);
  routedEffect(
    () => openKind(),
    (kind) => tabKind.set(kind),
  );
  return (
    <MenuTabs
      tabs={
        <For each={kinds}>
          {(kind) => (
            <Tab
              state={createMenuTab({ kind, sizeable, enabled: true, active: () => emitted(openKind) === kind, onClick: () => { if (tab.get().kind !== kind) onOpenTab(kind); } })}
              host={{ "data-slot": "tabs" }}
            />
          )}
        </For>
      }
      body={
        <ModuleSidebarBody host={{ "data-slot": "body", ...(inheritOverflow === true ? { style: { overflow: "inherit" } } : {}) }}>
          <Show when={tab.signal()} keyed>
            {(open) => props.children(open)}
          </Show>
        </ModuleSidebarBody>
      }
    />
  );
}
