// The links and sounds of a page's stickers, while it is edited: the activities they can go to, and the open popup.
//
// Consumers: the Cover and Poster editors, ../sprite, ../text (the menu line and the badge), ./link-picker.tsx, ./sound-popup.tsx.
// Cases: links.test.tsx.
import type { Asset, AssetId, Audio, LiteModule, ModuleId, StickerLink } from "../../../../contract/index";
import { createAsyncLoader } from "../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { callChange, type Sticker, type Stickers } from "../state";
import type { SpriteSticker } from "../sprite/state";
import type { Text } from "../text/state";

/** A sticker that can have a link and a sound. */
export type LinkedSticker = Pick<SpriteSticker | Text, "link" | "audio" | "hidden" | "hoverAnimation">;

export interface StickerLinks {
  readonly assetId: AssetId;
  /** The activities of the JIG in their order, this page included. */
  readonly modules: Mutable<readonly LiteModule[]>;
  /** Whether `modules` was loaded since the page opened. Until then an activity that isn't in it may be a new one. */
  readonly isFresh: Mutable<boolean>;
  /** The sticker that the picker is open for. */
  readonly picking: Mutable<LinkedSticker | null>;
  /** The sticker whose sound is being recorded or chosen. */
  readonly voicing: Mutable<LinkedSticker | null>;
  /** The page itself, which no link goes to. */
  readonly moduleId: ModuleId;
  /** Loads the activities again: the sidebar may have changed them. */
  refresh(): void;
}

export function linkedStickerOf(sticker: Sticker): LinkedSticker | null {
  if (sticker.kind === "Sprite") return sticker.sprite;
  return sticker.kind === "Text" ? sticker.text : null;
}

/** null for an asset that is no JIG: it has no activities to go to. */
export function createStickerLinks(assetId: AssetId, moduleId: ModuleId, asset: Asset): StickerLinks | null {
  if (!("jigId" in assetId)) return null;
  const { jigId } = assetId;
  const modules = createMutable<readonly LiteModule[]>("jig" in asset ? asset.jig.jigData.modules : []);
  const isFresh = createMutable(false);
  const loader = createAsyncLoader();
  return {
    assetId,
    modules,
    isFresh,
    picking: createMutable<LinkedSticker | null>(null),
    voicing: createMutable<LinkedSticker | null>(null),
    moduleId,
    refresh: () =>
      loader.load(async (run, client) => {
        const resp = await run(client.noAuth("jig.GetDraft", { jig_id: jigId }));
        // Without an answer the activities from before stay, and no link is called broken.
        if (!resp.ok) return;
        modules.set(resp.value.jigData.modules);
        isFresh.setNeq(true);
      }),
  };
}

export function openPicker(links: StickerLinks, sticker: LinkedSticker): void {
  links.refresh();
  links.picking.set(sticker);
}

/** A sticker that gets its first link or sound shows that it can be clicked; the author can take the effect away. */
function showClickable({ link, audio, hidden, hoverAnimation }: LinkedSticker): void {
  if (link.get() === undefined && audio.get() === undefined && hidden.get() === null && hoverAnimation.get() === null) hoverAnimation.set("Grow");
}

export function setSound<T>(stickers: Stickers<T>, sticker: LinkedSticker, audio: Audio | undefined): void {
  if (audio !== undefined) showClickable(sticker);
  sticker.audio.set(audio);
  callChange(stickers);
}

/** Saves the picked link. What a click hides or shows doesn't also lead away, so that effect goes. */
export function setLink<T>(stickers: Stickers<T>, sticker: LinkedSticker, link: StickerLink | undefined): void {
  if (link !== undefined) {
    sticker.hidden.setNeq(null);
    showClickable(sticker);
  }
  sticker.link.set(link);
  callChange(stickers);
}

/** Reactive: whether a sticker of the page has a link. */
export function hasLinks<T>(stickers: Stickers<T>): boolean {
  return stickers.list.signal().some((item) => linkedStickerOf(stickers.as.sticker(item))?.link.signal() !== undefined);
}

export type LinkTarget = { readonly kind: "Finish" } | { readonly kind: "Module"; readonly module: LiteModule; readonly index: number } | { readonly kind: "Broken" };

/** Reactive: what a link goes to; undefined while that isn't known. */
export function linkTarget(links: StickerLinks, link: StickerLink): LinkTarget | undefined {
  if (link === "Finish") return { kind: "Finish" };
  const modules = links.modules.signal();
  const index = modules.findIndex(({ stable_id }) => stable_id === link.Module);
  const module = modules[index];
  if (module !== undefined) return { kind: "Module", module, index };
  return links.isFresh.signal() ? { kind: "Broken" } : undefined;
}
