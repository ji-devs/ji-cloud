// The content step of Video: its open tab, the video, the texts or the images.
//
// Owns: entry/module/video/edit/src/base/sidebar/step_2/state.rs.
// Differs from embed: entry/module/video/edit/src/base/sidebar/step_2/state.rs:23 has the "video" tab in place of "embed".
// Consumers: ./step-2.tsx. Cases: step-2.test.tsx.
import { expectJi, panic } from "../../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../../ui/tabs/state";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { createImageSearch, dropImageSearch, type ImageSearchState } from "../../../../../../systems/image-search/state";
import { addSprite } from "../../../../../../systems/stickers/actions";
import { settings as debugSettings } from "../../../debug";
import type { Base } from "../../state";

/** A new object is a new tab body, also when the open tab is clicked. */
export type Step2Tab =
  | { readonly kind: "video" }
  /** The text editor is the base's, because the stage opens it too. */
  | { readonly kind: "text" }
  | { readonly kind: "image"; readonly images: ImageSearchState };

export interface Step2State {
  readonly sidebar: SidebarState<Base>;
  readonly tab: Mutable<Step2Tab>;
}

/** Step2::new. */
export function createStep2(sidebar: SidebarState<Base>): Step2State {
  return { sidebar, tab: createMutable(createTab(sidebar.base, debugSettings().contentTab ?? "video")) };
}

const NEXT: Readonly<Record<Step2Tab["kind"], Step2Tab["kind"] | undefined>> = { video: "text", text: "image", image: undefined };

/** next_kind: the tab Continue opens; undefined on the last one. */
export function nextKind(state: Step2State): Step2Tab["kind"] | undefined {
  return NEXT[state.tab.get().kind];
}

/** Tab::new. */
export function createTab(base: Base, kind: MenuTabKind): Step2Tab {
  switch (kind) {
    case "video":
    case "text":
      return { kind };
    case "image":
      return {
        kind,
        images: createImageSearch(
          { kind: "Sticker", tagsPriority: base.getImageTagPriorities(), keepAlive: true },
          { onSelect: (image) => addSprite(base.stickers, expectJi(image, "ImageSearchKind::Sticker should never call on_select with `None`")) },
        ),
      };
    default:
      return panic("not implemented: unsupported tab kind!");
  }
}

/** Opens a tab made anew; the one it replaces ends with its search. */
export function openTab({ sidebar, tab }: Step2State, kind: Step2Tab["kind"]): void {
  dropTab(tab.replace(createTab(sidebar.base, kind)));
}

export function dropTab(tab: Step2Tab): void {
  if (tab.kind === "image") dropImageSearch(tab.images);
}
