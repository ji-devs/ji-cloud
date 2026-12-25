// The content step's sidebar of Video: the video first, then texts and images, which need a video to be there.
//
// Owns: entry/module/video/edit/src/base/sidebar/step_2/dom.rs.
// Differs from embed: entry/module/video/edit/src/base/sidebar/step_2/dom.rs:55-64 offers YouTube and Vimeo only.
// Consumers: ../../../state.ts. Cases: step-2.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { emitted, routedEffect, routedMemo } from "../../../../../../../lib/routed";
import { MenuTabs } from "../../../../../../../ui/menu-tabs/menu-tabs";
import { createMenuTab } from "../../../../../../../ui/tabs/state";
import { Tab } from "../../../../../../../ui/tabs/tab";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { ModuleSidebarBody } from "../../../../../../shell/edit/components/module-sidebar-body";
import { EmbedSelect } from "../../../../../../groups/design/edit/embed/select/select";
import { createEmbedSelect, EMBED_SELECT_VIDEO_ONLY } from "../../../../../../groups/design/edit/embed/select/state";
import { ImageSearch } from "../../../../../../systems/image-search/image-search";
import { TextEditorControlsPanel } from "../../../../../../systems/text/text-editor-controls/controls";
import type { Base } from "../../state";
import { createStep2, dropTab, nextKind, openTab, type Step2State, type Step2Tab } from "./state";

const TAB_KINDS: readonly Step2Tab["kind"][] = ["video", "text", "image"];

export function Step2(props: { readonly sidebar: SidebarState<Base> }): JSX.Element {
  const sidebar = untrack(() => props.sidebar);
  const { base, tabKind } = sidebar;
  const state = createStep2(sidebar);
  base.continueNextFn.set(
    () => {
      const kind = nextKind(state);
      if (kind === undefined) return false;
      openTab(state, kind);
      return true;
    },
    () => dropTab(state.tab.get()),
  );
  routedEffect(
    () => ({ isEmpty: base.embed.signal() === null, kind: state.tab.signal().kind }),
    ({ isEmpty, kind }) => {
      tabKind.set(kind);
      base.canContinue.setNeq(kind !== "video" || !isEmpty);
    },
  );
  // Legacy behavior: entry/module/video/edit/src/base/sidebar/step_2/dom.rs:52-60 (PB-Q-video-08): a new object, and so new
  // tabs with a new body, each time the embed is set: the field of the link loses the focus when the first valid link
  // adds the video.
  const embed = routedMemo(() => ({ isEmpty: base.embed.signal() === null }));
  return (
    <Show when={emitted(embed)} keyed>
      {({ isEmpty }) => <Tabs state={state} isEmpty={isEmpty} />}
    </Show>
  );
}

function Tabs(props: { readonly state: Step2State; readonly isEmpty: boolean }): JSX.Element {
  const { state, isEmpty } = untrack(() => ({ ...props }));
  const { base } = state.sidebar;
  const body = (tab: Step2Tab): JSX.Element => {
    switch (tab.kind) {
      case "video":
        return <EmbedSelect state={createEmbedSelect(EMBED_SELECT_VIDEO_ONLY, base.stickers, base.embed)} />;
      case "text":
        return <TextEditorControlsPanel editor={base.textEditor} />;
      case "image":
        return <ImageSearch state={tab.images} />;
    }
  };
  return (
    <MenuTabs
      tabs={
        <For each={TAB_KINDS}>
          {(kind) => (
            <Tab
              state={createMenuTab({
                kind,
                sizeable: false,
                enabled: kind === "video" || !isEmpty,
                active: () => state.tab.signal().kind === kind,
                onClick: () => openTab(state, kind),
              })}
              host={{ "data-slot": "tabs" }}
            />
          )}
        </For>
      }
      body={
        <ModuleSidebarBody host={{ "data-slot": "body" }}>
          <Show when={state.tab.signal()} keyed>
            {(tab) => body(tab)}
          </Show>
        </ModuleSidebarBody>
      }
    />
  );
}
