// The image search of the editors' sidebars: what is searched, what was found and what was used recently
// (components/src/image/search/state.rs, callbacks.rs).
//
// Owns: createImageSearch and the types of its options. Consumers: the Image tab of the cards editor, the background
// pickers, and every other editor sidebar that adds an image; the view is image-search.tsx, the requests actions.ts.
// Cases: actions.test.ts, image-search.test.tsx.
import type { Image, ImageFileKind, ImageId, ImageStyle, ImageStyleId, ImageType, MediaLibrary, UserProfile, WebImageSearchItem } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { endOwnership, loadStyles } from "./actions";
import { createImageGenerate, type ImageGenerateState } from "./generate/state";
import type { ImageTag } from "./tag";

/** state.rs:18: how many recent images are asked for and kept. */
export const RECENT_COUNT = 12;

const STR_SELECT_IMAGE = "Select image";
const STR_SELECT_BACKGROUND = "Select a background";
const STR_SELECT_OVERLAY = "Search a shape or number";

/**
 * Background and Overlay add their image tag to the search; Sticker filters by the image size instead, because every
 * image is a sticker unless it says otherwise (state.rs:101-108).
 */
export type ImageSearchKind = "Background" | "Overlay" | "Sticker";

const LABELS: Readonly<Record<ImageSearchKind, string>> = {
  Background: STR_SELECT_BACKGROUND,
  Overlay: STR_SELECT_OVERLAY,
  Sticker: STR_SELECT_IMAGE,
};

export function imageSearchKindLabel(kind: ImageSearchKind): string {
  return LABELS[kind];
}

export interface ImageSearchOptions {
  readonly kind: ImageSearchKind;
  readonly upload: boolean;
  readonly filters: boolean;
  readonly tags: readonly ImageTag[] | null;
  readonly tagsPriority: readonly ImageTag[] | null;
  /** The caller owns the state beyond its view (a tab the user comes back to) and ends it with dropImageSearch. */
  readonly keepAlive: boolean;
}

export const DEFAULT_IMAGE_SEARCH_OPTIONS: ImageSearchOptions = {
  kind: "Sticker",
  upload: true,
  filters: true,
  tags: null,
  tagsPriority: null,
  keepAlive: false,
};

export interface ImageSearchCallbacks {
  /** An image was chosen by a click or an upload; null when a background or overlay is cleared. */
  readonly onSelect?: ((image: Image | null) => void) | undefined;
}

/** An image of the library that may need a paid plan. */
export interface PremiumableImage {
  readonly id: ImageId;
  readonly lib: MediaLibrary;
  readonly kind: ImageFileKind;
  readonly isPremium: boolean;
}

/** Which source is searched, with its results. A new object is a new search: the view builds its filters anew. */
export type SearchMode =
  | { readonly kind: "Sticker"; readonly images: Mutable<readonly PremiumableImage[]> }
  | { readonly kind: "Web"; readonly images: Mutable<readonly WebImageSearchItem[]> }
  /** The images the user made with "Generate with AI". */
  | { readonly kind: "Generated"; readonly images: Mutable<readonly PremiumableImage[]> };

export function stickerMode(images: readonly PremiumableImage[] = []): SearchMode {
  return { kind: "Sticker", images: createMutable(images) };
}

export function webMode(images: readonly WebImageSearchItem[] = []): SearchMode {
  return { kind: "Web", images: createMutable(images) };
}

export function generatedMode(images: readonly PremiumableImage[] = []): SearchMode {
  return { kind: "Generated", images: createMutable(images) };
}

export type NextPage = { readonly page: number } | "End";

export interface ImageSearchState {
  readonly options: ImageSearchOptions;
  readonly callbacks: ImageSearchCallbacks;
  readonly searchMode: Mutable<SearchMode>;
  readonly recentList: Mutable<readonly Image[]>;
  /** Loads the styles, once, from the creation of the state. */
  readonly initLoader: AsyncLoader;
  /** The searches, uploads and choices: a new one drops the one before it, whatever it was for. */
  readonly loader: AsyncLoader;
  /** The recent list, on its own, so that the next page of a search does not drop it. */
  readonly recentLoader: AsyncLoader;
  readonly checkboxChecked: Mutable<boolean>;
  readonly selectedImageType: Mutable<ImageType | null>;
  /** Null until they are loaded; the view waits for them. */
  readonly styles: Mutable<readonly ImageStyle[] | null>;
  readonly selectedStyles: Set<ImageStyleId>;
  /** Whether the recent list is asked for and shown: not for an overlay. */
  readonly recent: boolean;
  readonly query: Mutable<string>;
  /** "Generate with AI"; null for an overlay, which does not offer it. */
  readonly generate: ImageGenerateState | null;
  user: UserProfile | null;
  nextPage: NextPage;
  /** Whether the state has an owner: its view while that is on the page, or a keepAlive caller. And the running task of each loader that keeps the state alive without it (actions.ts). */
  mounted: boolean;
  readonly holders: Map<AsyncLoader, symbol>;
}

/** ImageSearch::new. The styles are asked for at once, not when the view appears. */
export function createImageSearch(options: Partial<ImageSearchOptions>, callbacks: ImageSearchCallbacks): ImageSearchState {
  const allOptions = { ...DEFAULT_IMAGE_SEARCH_OPTIONS, ...options };
  const state: ImageSearchState = {
    options: allOptions,
    callbacks,
    searchMode: createMutable(stickerMode()),
    recentList: createMutable<readonly Image[]>([]),
    initLoader: createAsyncLoader(),
    loader: createAsyncLoader(),
    recentLoader: createAsyncLoader(),
    // An overlay search never shows its checkbox and always filters by its tag (state.rs:55-59).
    checkboxChecked: createMutable(allOptions.kind !== "Sticker"),
    selectedImageType: createMutable<ImageType | null>(null),
    styles: createMutable<readonly ImageStyle[] | null>(null),
    selectedStyles: new Set(),
    recent: allOptions.kind !== "Overlay",
    query: createMutable(""),
    generate: allOptions.kind === "Overlay" ? null : createImageGenerate(allOptions.kind === "Background"),
    user: null,
    nextPage: { page: 0 },
    mounted: allOptions.keepAlive,
    holders: new Map(),
  };
  loadStyles(state);
  return state;
}

/** The end of a state made with keepAlive, by the caller that made it. */
export function dropImageSearch(state: ImageSearchState): void {
  endOwnership(state);
}
