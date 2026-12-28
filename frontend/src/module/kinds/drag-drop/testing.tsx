// Stickers without a picture or a layout, for the tests of the stages: `vi.mock(".../stickers-raw", () => import(".../testing"))`.
//
// Owns: test helpers only. Consumers: the component tests of module/kinds/drag-drop. Cases: none of its own.
import type { JSX } from "@solidjs/web";
import { flush, For, untrack } from "solid-js";
import type { GroupsDesignSticker, ThemeId } from "../../../contract/index";
import { stickerTransform } from "../../../lib/module-body/design";
import type { Mutable } from "../../../lib/mutable";
import type { Pair } from "../../../lib/stage";
import type { EmbedTags } from "../../systems/stickers/embed/tags";
import { effectiveTransform, type BaseRawRenderOptions } from "../../systems/stickers/render-options";

interface StickerRawProps {
  readonly sticker: GroupsDesignSticker;
  readonly themeId: ThemeId;
  readonly embedTags: EmbedTags;
  readonly opts?: BaseRawRenderOptions;
}

const sizes = new WeakMap<Element, Mutable<Pair | null>>();

function label(sticker: GroupsDesignSticker): string {
  return "Text" in sticker ? (/"text":"([^"]*)"/.exec(sticker.Text.value)?.[1] ?? "") : "picture";
}

export function StickerRaw(props: StickerRawProps): JSX.Element {
  const { sticker, opts } = untrack(() => ({ ...props }));
  const keepSize = (element: Element): void => {
    if (opts?.size !== undefined) sizes.set(element, opts.size);
  };
  return (
    <b
      data-testid="fakeSticker"
      data-theme={props.themeId}
      data-embedtags={Object.entries(props.embedTags).filter(([, isDrawn]) => isDrawn).map(([tag]) => tag).join(" ")}
      data-at={effectiveTransform(stickerTransform(sticker), opts).translation.slice(0, 2).join(" ")}
      data-raised={opts?.raised === undefined ? undefined : String(opts.raised())}
      style={opts?.mixin?.style}
      ref={[keepSize, opts?.mixin?.ref]}
    >
      {label(sticker)}
    </b>
  );
}

export function StickersRaw(props: { readonly stickers: readonly GroupsDesignSticker[]; readonly themeId: ThemeId; readonly embedTags: EmbedTags }): JSX.Element {
  return <For each={props.stickers}>{(sticker) => <StickerRaw sticker={sticker} themeId={props.themeId} embedTags={props.embedTags} />}</For>;
}

/** The stickers on the page, in their order. */
export function stickers(root: ParentNode = document): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('[data-testid="fakeSticker"]')];
}

/** The sticker is measured. */
export function measure(element: HTMLElement): void {
  sizes.get(element)?.set([100, 50]);
  flush();
}

/** A pointer event; without a target, on the window. */
export function pointer(type: string, x: number, y: number, target: EventTarget = window, isPrimary = true): void {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
  Object.defineProperty(event, "isPrimary", { value: isPrimary });
  target.dispatchEvent(event);
  flush();
}
