// Pixel effects on a library image (frontend/apps/crates/utils/src/image_effects.rs).
//
// Owns: loading an image into a canvas and removing its white background.
// Consumers: the sprite stickers, the legacy puzzle. Cases: image-effects.test.ts.
import type { Image as LibraryImage, Result } from "../contract/index";
import { panic, rethrowIfCrash, unwrapJi, unwrapOkJi } from "./crash";
import { moduleImageUrl } from "./path";

/** A pixel counts as white when red, green and blue are all above this. */
export const WHITE_THRESHOLD = 250;

/** How long a failed image waits before it crashes the page: a little over ten days. */
export const LOAD_FAILURE_DELAY_MS = 900_000_000;

export interface ImageEffect {
  readonly imageElement: HTMLImageElement;
  readonly canvas: HTMLCanvasElement;
  /** The image's natural size. */
  readonly width: number;
  readonly height: number;
  /** do_remove_white: makes the white pixels transparent; finalize shows it. */
  removeWhite(): void;
  /** finalize: writes the pixels back to the canvas. */
  finalize(): void;
  /** to_blob_url: a PNG object URL, which the caller owns. */
  toBlobUrl(): Promise<string>;
}

/** awsm_web's image loader: another origin is asked with CORS, so that the canvas stays readable. */
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    if (/^https?:\/\//.test(url) && new URL(url).origin !== window.location.origin) image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image"));
    image.src = url;
  });
}

/** get_image_data().unwrap_ji(): an image without a size, or a tainted canvas, crashes. */
function readPixels(ctx: CanvasRenderingContext2D, width: number, height: number): ImageData {
  let read: Result<ImageData, unknown>;
  try {
    read = { ok: true, value: ctx.getImageData(0, 0, width, height) };
  } catch (error) {
    rethrowIfCrash(error);
    read = { ok: false, error };
  }
  return unwrapOkJi(read);
}

/** Sets the alpha of every white pixel of RGBA data to 0. */
export function removeWhitePixels(data: Uint8ClampedArray): void {
  for (let at = 0; at + 3 < data.length; at += 4) {
    if ((data[at] ?? 0) > WHITE_THRESHOLD && (data[at + 1] ?? 0) > WHITE_THRESHOLD && (data[at + 2] ?? 0) > WHITE_THRESHOLD) data[at + 3] = 0;
  }
}

/** ImageEffect::new, on the resized picture of the library image. */
export function createImageEffect(image: LibraryImage, options?: ImageEffectOptions): Promise<ImageEffect> {
  return createImageEffectFromUrl(moduleImageUrl(image.lib, image.kind, "Resized", image.id), options);
}

export interface ImageEffectOptions {
  /** Drawn on; default: a new one. */
  readonly canvas?: HTMLCanvasElement | undefined;
  readonly onLoadFailed?: (() => void) | undefined;
}

/** ImageEffect::new_url. */
export async function createImageEffectFromUrl(url: string, options: ImageEffectOptions = {}): Promise<ImageEffect> {
  let image: HTMLImageElement;
  try {
    image = await loadImage(url);
  } catch (error) {
    rethrowIfCrash(error);
    options.onLoadFailed?.();
    // Legacy behavior: a picture that does not load just never appears; the page would crash ten days later
    // (frontend/apps/crates/utils/src/image_effects.rs:33, PB-Q-shared-board-510).
    await new Promise((resolve) => setTimeout(resolve, LOAD_FAILURE_DELAY_MS));
    return panic("could not load image!");
  }
  const { naturalWidth: width, naturalHeight: height } = image;
  const canvas = options.canvas ?? document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = unwrapJi(canvas.getContext("2d"));
  ctx.drawImage(image, 0, 0);
  const pixels = readPixels(ctx, width, height);

  return {
    imageElement: image,
    canvas,
    width,
    height,
    removeWhite: () => removeWhitePixels(pixels.data),
    finalize: () => {
      ctx.clearRect(0, 0, width, height);
      ctx.putImageData(pixels, 0, 0);
    },
    toBlobUrl: async () => URL.createObjectURL(unwrapJi(await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve)))),
  };
}
