// The state of a picture or text sticker (entry/module/legacy/play/src/base/design/sticker/image/state.rs).
// Consumers: image.tsx, actions.ts. Cases: image.test.tsx.
import type { HideToggle, LegacyDesignSticker } from "../../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { Pair } from "../../../../../../../lib/stage";
import type { Base } from "../../../state";

export interface ImagePlayer {
  readonly base: Base;
  readonly raw: LegacyDesignSticker;
  /** Design px: the saved size, else the picture's own once it has loaded. */
  readonly size: Mutable<Pair | null>;
  readonly controller: Controller;
}

export interface Controller {
  /** What a click is tested against; there from the load on. */
  element: Element | undefined;
  readonly hidden: Mutable<boolean>;
  hasToggledOnce: boolean;
  readonly hideToggle: HideToggle | undefined;
  readonly audioFilename: string | undefined;
  readonly isInteractive: boolean;
}

export function createImagePlayer(base: Base, raw: LegacyDesignSticker): ImagePlayer {
  return {
    base,
    raw,
    size: createMutable<Pair | null>(raw.override_size ?? null),
    controller: {
      element: undefined,
      hidden: createMutable(raw.hide),
      hasToggledOnce: false,
      hideToggle: raw.hide_toggle,
      audioFilename: raw.audio_filename,
      isInteractive: raw.hide_toggle !== undefined || raw.audio_filename !== undefined,
    },
  };
}

/** The HTML of a text sticker. */
export function stickerText({ kind }: LegacyDesignSticker): string | undefined {
  return typeof kind === "object" ? (kind.text ?? undefined) : undefined;
}

/** The HTML to draw; undefined for a sticker that is a picture, as a text with a file name is. */
export function drawnHtml(raw: LegacyDesignSticker): string | undefined {
  return raw.filename === "" ? stickerText(raw) : undefined;
}
