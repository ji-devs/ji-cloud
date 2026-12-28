// The content step of the Resource Cover editor: its open tab, texts or images.
//
// Owns: entry/module/resource-cover/edit/src/base/sidebar/step_2/state.rs. Consumers: ./step-2.tsx, ../sidebar.tsx.
// Differs from cover: entry/module/resource-cover/edit/src/base/sidebar/step_2/state.rs:20-28: it opens on the images, has
// no audio and gives the image search no tags.
// Cases: ../sidebar.test.tsx.
import { expectJi, panic } from "../../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../../ui/tabs/state";
import type { SidebarState } from "../../../../../../groups/design/edit/kind/base/sidebar/state";
import { createImageSearch, type ImageSearchState } from "../../../../../../systems/image-search/state";
import { addSprite } from "../../../../../../systems/stickers/actions";
import { settings as debugSettings } from "../../../debug";
import type { Base } from "../../state";

/** The texts have no state of their own: the text editor is the base's, because the stage opens it too. */
export type Tab = { readonly kind: "text" } | { readonly kind: "image"; readonly images: ImageSearchState };

export interface Step2State {
  readonly sidebar: SidebarState<Base>;
  readonly tab: Mutable<Tab>;
}

/** Step2::new. */
export function createStep2(sidebar: SidebarState<Base>): Step2State {
  return { sidebar, tab: createMutable(createTab(sidebar.base, debugSettings().contentTab ?? "image")) };
}

/** Tab::new. An image search ends with its view: nothing else holds the step's state. */
export function createTab(base: Base, kind: MenuTabKind): Tab {
  if (kind === "text") return { kind };
  if (kind !== "image") return panic(`not implemented: unsupported tab kind! ${kind}`);
  return {
    kind,
    images: createImageSearch(
      { kind: "Sticker" },
      { onSelect: (image) => addSprite(base.stickers, expectJi(image, "ImageSearchKind::Sticker should never call on_select with `None`")) },
    ),
  };
}
