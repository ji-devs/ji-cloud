// The content step of Drag & Drop, Find the Answer and Listen & Learn: its open tab, texts or images.
//
// Owns: entry/module/{drag-drop,find-answer,tapping-board}/edit/src/base/sidebar/step_2/state.rs.
// Consumers: ./step-2-find-answer-tapping-board.tsx, kinds/drag-drop/edit/base/sidebar/step-2/step-2.tsx. Cases: step-2.test.tsx.
import { expectJi, panic } from "../../../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../../../ui/tabs/state";
import { createImageSearch, dropImageSearch, type ImageSearchState } from "../../../../../../../systems/image-search/state";
import { addSprite } from "../../../../../../../systems/stickers/actions";
import type { Stickers } from "../../../../../../../systems/stickers/state";
import type { TextEditor } from "../../../../../../../systems/text/state";
import type { DesignExt } from "../../../../design-ext";
import type { ContinueNext } from "../../continue-next";
import type { SidebarState } from "../state";

/** The part of a kind's base that this step uses. */
export interface Step2Base<Sticker> extends Pick<DesignExt, "getImageTagPriorities"> {
  readonly stickers: Stickers<Sticker>;
  /** Shown by the Text tab; it is the base's, because the stage opens it too. */
  readonly textEditor: TextEditor;
  readonly continueNextFn: ContinueNext;
}

export type Step2Tab = { readonly kind: "text" } | { readonly kind: "image"; readonly images: ImageSearchState };

export interface Step2State<Sticker> {
  readonly sidebar: SidebarState<Step2Base<Sticker>>;
  readonly tab: Mutable<Step2Tab>;
}

/** Step2::new. `contentTab` is crate::debug::settings().content_tab. */
export function createStep2<Sticker>(sidebar: SidebarState<Step2Base<Sticker>>, contentTab: MenuTabKind | undefined): Step2State<Sticker> {
  return { sidebar, tab: createMutable(createTab(sidebar.base, contentTab ?? "text")) };
}

/** next_kind: the tab Continue opens; undefined on the last one. */
export function nextKind(kind: Step2Tab["kind"]): Step2Tab["kind"] | undefined {
  return kind === "text" ? "image" : undefined;
}

/** Tab::new. */
export function createTab<Sticker>(base: Step2Base<Sticker>, kind: MenuTabKind): Step2Tab {
  if (kind === "text") return { kind };
  if (kind !== "image") return panic("not implemented: unsupported tab kind!");
  return {
    kind,
    images: createImageSearch(
      { kind: "Sticker", tagsPriority: base.getImageTagPriorities(), keepAlive: true },
      { onSelect: (image) => addSprite(base.stickers, expectJi(image, "ImageSearchKind::Sticker should never call on_select with `None`")) },
    ),
  };
}

/** Opens a tab made anew; the one it replaces ends with its search. */
export function openTab<Sticker>({ sidebar, tab }: Step2State<Sticker>, kind: Step2Tab["kind"]): void {
  dropTab(tab.replace(createTab(sidebar.base, kind)));
}

export function dropTab(tab: Step2Tab): void {
  if (tab.kind === "image") dropImageSearch(tab.images);
}
