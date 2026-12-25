// The effects and flips of a picture sticker, and making the URL it is shown with.
//
// Owns: components/src/stickers/sprite/actions.rs, and following the effects of an edited sticker (sprite/dom.rs:51-58).
// The white pixels are lib/image-effects' part. Consumers: ./sprite.tsx, ./sprite-raw.tsx, ./menu/menu.tsx.
// Cases: sprite.test.tsx.
import type { Image as LibraryImage, SpriteEffect } from "../../../../contract/index";
import { handleCrash } from "../../../../lib/crash";
import { createImageEffect } from "../../../../lib/image-effects";
import { moduleImageUrl } from "../../../../lib/path";
import { routedEffect, routedOnCleanup } from "../../../../lib/routed";
import type { Pair } from "../../../../lib/stage";
import type { SpriteSticker } from "./state";

export function toggleRemoveWhite(sprite: SpriteSticker): void {
  sprite.effects.update((effects) => (effects.includes("remove_white") ? effects.filter((effect) => effect !== "remove_white") : [...effects, "remove_white"]));
}

export function toggleFlipHorizontal(sprite: SpriteSticker): void {
  sprite.flipHorizontal.update((flipped) => !flipped);
}

export function toggleFlipVertical(sprite: SpriteSticker): void {
  sprite.flipVertical.update((flipped) => !flipped);
}

export interface RenderedSprite {
  readonly src: string;
  /** The picture's natural size. */
  readonly size: Pair;
}

/** awsm_web's image loader: null when the picture does not load. */
function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    if (/^https?:\/\//.test(url) && new URL(url).origin !== window.location.origin) image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/**
 * load_and_render. A GIF without effects keeps its own file, so that it moves.
 * Legacy behavior: with an effect it goes through a canvas and stands still on its first frame
 * (frontend/apps/crates/components/src/stickers/sprite/actions.rs:35, PB-Q-shared-board-509).
 */
export async function loadAndRender(image: LibraryImage, effects: readonly SpriteEffect[], onLoadFailed?: () => void): Promise<RenderedSprite> {
  if (image.kind === "gif" && effects.length === 0) {
    const src = moduleImageUrl(image.lib, image.kind, "Resized", image.id);
    const loaded = await loadImage(src);
    if (loaded === null) {
      onLoadFailed?.();
      // Like any other picture that does not load, it just never appears.
      return new Promise<never>(() => undefined);
    }
    const { naturalWidth, naturalHeight } = loaded;
    return { src, size: [naturalWidth, naturalHeight] };
  }
  const effect = await createImageEffect(image, { onLoadFailed });
  for (const kind of effects) {
    switch (kind) {
      case "remove_white":
        effect.removeWhite();
    }
  }
  effect.finalize();
  return { src: await effect.toBlobUrl(), size: [effect.width, effect.height] };
}

/**
 * Draws the picture again at each change of its effects, for the life of the calling component. One picture is made at
 * a time: a change meanwhile waits, and of several only the last is drawn.
 */
export function followEffects(sprite: SpriteSticker): void {
  let waiting: readonly SpriteEffect[] | undefined;
  let isRunning = false;
  let isRemoved = false;
  routedOnCleanup(() => {
    isRemoved = true;
  });
  const run = async (): Promise<void> => {
    isRunning = true;
    while (waiting !== undefined) {
      const effects = waiting;
      waiting = undefined;
      const { src, size } = await loadAndRender(sprite.image.get(), effects);
      if (isRemoved) return;
      sprite.transform.size.set(size);
      sprite.src.set(src);
    }
    isRunning = false;
  };
  routedEffect(
    () => sprite.effects.signal(),
    (effects) => {
      waiting = effects;
      if (!isRunning) void run().then(undefined, handleCrash);
    },
  );
}
