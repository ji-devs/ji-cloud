// What a caller may ask of a rendered sticker.
//
// Owns: BaseRenderOptions, BaseRawRenderOptions, TransformOverride and the two button mixins of
// components/src/stickers/dom.rs. BaseRawRenderOptions::parent has no caller and is left out.
// Consumers: sprite, text, embed; the boards and Drag & Drop. Cases: stickers-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Sprite, Text, Transform } from "../../../contract/index";
import type { Mutable } from "../../../lib/mutable";
import type { Pair } from "../../../lib/stage";
import type { HostProps } from "../../../ui/host";
import type { StickerLinks } from "./link/state";

/** What a click on a saved sticker does. It is the sticker itself, so the same one is the same object. */
export type ClickedSticker = Pick<Sprite | Text, "link" | "audio">;

/** The editor's options. */
export interface BaseRenderOptions {
  /** The sticker's menu has the "Animations" line. */
  readonly animations: boolean;
  /** The sticker's menu has the lines for a link and a sound, and a sticker with one its badge. */
  readonly links?: StickerLinks | null | undefined;
}

/**
 * Another transform to draw the sticker with, read reactively; its saved data does not change. Always(t) is `t.signal`,
 * Sometimes(t) too: null means the sticker's own transform.
 */
export type TransformOverride = () => Transform | null;

/** What the caller puts on the sticker's element, applied after the sticker's own styles. */
export type StickerMixin = Omit<HostProps, "style"> & { readonly style?: JSX.CSSProperties | undefined };

/** The player's and preview's options. */
export interface BaseRawRenderOptions {
  /** Shared with the caller, who reads the size from it. Default: the sticker's own. */
  readonly size?: Mutable<Pair | null> | undefined;
  readonly transformOverride?: TransformOverride | undefined;
  /**
   * Of a sprite and an embed it goes on the positioned element, of a text on the text renderer inside the hide and
   * hover wrappers (stickers/sprite/dom.rs:185, text/dom.rs:282, embed/dom.rs:569). `style` may be a getter that reads
   * signals. Window listeners of the Rust mixin are onWindowCapture calls in the caller's component.
   */
  readonly mixin?: StickerMixin | undefined;
  /** Whether the sticker lies over the others, read reactively. */
  readonly raised?: (() => boolean) | undefined;
  /** The student clicked a sticker with a link or a sound. Without it, those do nothing. Read once. */
  readonly onStickerClick?: ((sticker: ClickedSticker) => void) | undefined;
  /** Its picture cannot be loaded, so the sticker never gets a size. */
  readonly onLoadFailed?: (() => void) | undefined;
}

/** The z-index of the positioned element of a sticker. */
export function stickerLevel(options: BaseRawRenderOptions | undefined): number | undefined {
  return options?.raised?.() === true ? 1 : undefined;
}

/** The transform to draw, reactive: the override's, else the sticker's own. */
export function effectiveTransform(own: Transform, options: BaseRawRenderOptions | undefined): Transform {
  return options?.transformOverride?.() ?? own;
}

/** mixin_sticker_button_signal. */
export function stickerButtonStyle(isButton: boolean): JSX.CSSProperties {
  return { cursor: isButton ? "pointer" : "initial", "user-select": "none", "-webkit-user-select": "none" };
}
/** mixin_sticker_button. */
export const STICKER_BUTTON_STYLE: Readonly<JSX.CSSProperties> = { cursor: "pointer", "user-select": "none", "-webkit-user-select": "none" };
