// The requests of the image search and what their answers do (components/src/image/search/actions.rs).
//
// Owns: search, paging, the recent list, uploads and selection. Every request but the styles and the read of the recent
// list goes through one loader, so a new one drops the running one: its answer is ignored and its request aborted, unless
// that is an upload.
// Consumers: image-search.tsx, generate/actions.ts.
// Cases: actions.test.ts.
import { untrack } from "solid-js";
import type { Client, Image, ImageId, ImageSearchQuery, RecentImageUse, UserImageListQuery, UserProfile, WebImageSearchQuery } from "../../../contract/index";
import { api } from "../../../lib/api";
import type { AsyncLoader, LoaderTask, Run } from "../../../lib/async-loader";
import { handleCrash, panic, unwrapOkJi } from "../../../lib/crash";
import { isDebugLog, REMOTE_TARGET } from "../../../lib/env";
import { isMaybeImage, STR_NOT_AN_IMAGE, uploadUserImage } from "../../../lib/image-upload";
import { error as toastError } from "../../../ui/toasts/toasts";
import { ownMode, RECENT_COUNT, stickerMode, webMode, type ImageSearchState, type NextPage } from "./state";
import { ImageTag } from "./tag";
import { STR_WEB_IMAGE_FAILED, webToImage } from "./types";

const STR_UPLOAD_FAILED = "We couldn’t upload this image. Please try again, or try another one.";

/** log::info! and log::error!: builds with a logger only. */
export function logInfo(message: string): void {
  if (isDebugLog(REMOTE_TARGET)) console.info(message);
}

export function logError(message: string, detail?: unknown): void {
  if (!isDebugLog(REMOTE_TARGET)) return;
  if (detail === undefined) console.error(message);
  else console.error(message, detail);
}

/** get_styles in ImageSearch::new: without them the view stays on "Loading...". */
export function loadStyles(state: ImageSearchState): void {
  state.initLoader.load(async (run, client) => {
    state.styles.set(unwrapOkJi(await run(client.withAuth("meta.Get", {}))).image_styles);
  });
}

/** Loads a task that keeps the state alive after the view is gone, as the Rc clone in its future did. */
export function loadHolding(state: ImageSearchState, loader: AsyncLoader, task: LoaderTask): void {
  const holder = Symbol("image search task");
  state.holders.set(loader, holder);
  loader.load(async (run, client, signal) => {
    await task(run, client, signal);
    if (state.holders.get(loader) === holder) state.holders.delete(loader);
  });
}

/**
 * The view is gone and with it the last owner of the state, unless a running search, upload or selection still holds it:
 * that one finishes (an upload still calls onSelect). Anything else that runs is dropped (Drop for AsyncLoader).
 */
export function release(state: ImageSearchState): void {
  if (!state.options.keepAlive) endOwnership(state);
}

/**
 * The styles task captured only the styles, so it ends with the state; every other task captured the state itself
 * (loadHolding). Pictures that are being made are held by the generate state alone
 * (generate/actions.ts), so nothing here ends that.
 */
export function endOwnership(state: ImageSearchState): void {
  // A cancelled task holds nothing any more: Back while a picture is saved leaves its loader here, no longer loading.
  if (untrack(() => [...state.holders.keys()].some((loader) => loader.isLoading()))) return;
  state.initLoader.cancel();
  state.loader.cancel();
  state.recentLoader.cancel();
}

export function setSelected(state: ImageSearchState, image: Image): void {
  state.callbacks.onSelect?.({ ...image });
  addRecent(state, image);
}

export function clearSelected(state: ImageSearchState): void {
  state.callbacks.onSelect?.(null);
}

export function onWebImageClick(state: ImageSearchState, url: string): void {
  loadHolding(state, state.loader, async (run, client) => {
    const image = await run(webToImage(url, client));
    if (image.ok) setSelected(state, image.value);
    else toastError(STR_WEB_IMAGE_FAILED);
  });
}

/** Searches the source shown when the task starts: from its beginning, or the next page of it. */
export function search(state: ImageSearchState, next: Exclude<NextPage, "End"> = { page: 0 }): void {
  loadHolding(state, state.loader, async (run, client) => {
    const { kind } = state.searchMode.get();
    if (kind === "Sticker") await searchLibrary(state, "page" in next ? next.page : 0, run, client);
    else if (kind === "Web") await searchWeb(state, run, client);
    else await searchOwn(state, "after" in next ? next.after : null, run, client);
  });
}

/** The first page and the recent images, at the same time. */
export function fetchInitData(state: ImageSearchState): void {
  loadHolding(state, state.loader, (run, client) => searchLibrary(state, 0, run, client));
  if (state.recent) loadHolding(state, state.recentLoader, (run, client) => getRecent(state, run, client));
}

async function searchWeb(state: ImageSearchState, run: Run, client: Client): Promise<void> {
  const query: WebImageSearchQuery = { q: state.query.get() };
  const imageType = state.selectedImageType.get();
  if (imageType !== null) query.imageType = imageType;
  const answer = await run(client.withAuth("search.WebImageSearch", {}, query));
  if (answer.ok) state.searchMode.set(webMode(answer.value.images));
  else logError("web image search", answer.error);
}

async function searchOwn(state: ImageSearchState, after: ImageId | null, run: Run, client: Client): Promise<void> {
  const query: UserImageListQuery = { q: state.query.get() };
  if (after !== null) query.after = after;
  const answer = await run(client.withAuth("image.user.List", {}, query));
  if (!answer.ok) {
    logError("own image search", answer.error);
    return;
  }
  const images = answer.value.images.map(({ metadata: { id, kind } }) => ({ id, lib: "User" as const, kind: kind === "gif" ? ("gif" as const) : ("png" as const), isPremium: false }));
  const mode = state.searchMode.get();
  if (after !== null && mode.kind === "Own") mode.images.update((shown) => [...shown, ...images]);
  else state.searchMode.set(ownMode(images));
  const last = images.at(-1);
  state.nextPage = answer.value.has_more && last !== undefined ? { after: last.id } : "End";
}

/** The tags of a search: the kind's own tag is added or taken out by the checkbox (actions.rs:191-208). */
function searchTags(state: ImageSearchState): readonly ImageTag[] {
  const tags = [...(state.options.tags ?? [])];
  const { kind } = state.options;
  if (kind === "Sticker") return tags;
  const own = kind === "Background" ? ImageTag.BackgroundLayer1 : ImageTag.BackgroundLayer2;
  if (!state.checkboxChecked.get()) return tags.filter((tag) => tag !== own);
  return tags.includes(own) ? tags : [...tags, own];
}

/** ImageSearchQuery's serde attributes: lists are comma separated and left out when empty. */
export function librarySearchQuery(state: ImageSearchState, user: UserProfile, page: number): ImageSearchQuery {
  const query: ImageSearchQuery = { q: state.query.get(), page };
  const styles = [...state.selectedStyles];
  const affiliations = user.affiliations ?? [];
  const tags = searchTags(state);
  const tagsPriority = state.options.tagsPriority ?? [];
  if (state.options.kind === "Sticker" && state.checkboxChecked.get()) query.size = "Sticker";
  if (styles.length > 0) query.styles = styles.join(",");
  if (affiliations.length > 0) query.affiliations = affiliations.join(",");
  if (tags.length > 0) query.tags = tags.join(",");
  if (tagsPriority.length > 0) query.tagsPriority = tagsPriority.join(",");
  return query;
}

async function searchLibrary(state: ImageSearchState, page: number, run: Run, client: Client): Promise<void> {
  if (state.user === null) {
    const profile = await run(client.withAuth("user.profile.Get", {}));
    // Err(_) => todo!() (actions.rs:283).
    state.user = profile.ok ? profile.value : panic("not yet implemented");
  }
  const answer = await run(client.withAuth("image.Search", {}, librarySearchQuery(state, state.user, page)));
  if (!answer.ok) {
    logError("image search", answer.error);
    return;
  }
  const images = answer.value.images.map(({ metadata }) => ({ id: metadata.id, lib: "Global" as const, kind: metadata.kind, isPremium: metadata.is_premium }));
  if (page === 0) {
    state.searchMode.set(stickerMode(images));
  } else {
    const mode = state.searchMode.get();
    if (mode.kind !== "Sticker") panic("internal error: entered unreachable code: Only the Jigzi library has more pages");
    else mode.images.update((shown) => [...shown, ...images]);
  }
  const next = page + 1;
  state.nextPage = next >= answer.value.pages ? "End" : { page: next };
}

/** The recent images are a list for each use. */
function usedAs(state: ImageSearchState): RecentImageUse {
  return state.options.kind === "Background" ? "Background" : "Picture";
}

async function getRecent(state: ImageSearchState, run: Run, client: Client): Promise<void> {
  const answer = await run(client.withAuth("image.recent.List", {}, { limit: RECENT_COUNT, used_as: usedAs(state) }));
  if (!answer.ok) {
    logError("Error getting recent images");
    return;
  }
  state.recentList.set(answer.value.images.map(({ id, library, kind }) => ({ id, lib: library, kind })));
}

function isSameImage(a: Image, b: Image): boolean {
  return a.id === b.id && a.lib === b.lib && a.kind === b.kind;
}

/** A new image of the user's own comes first in the list of them, while that is shown. */
export function addOwn(state: ImageSearchState, image: Image): void {
  const mode = state.searchMode.get();
  if (mode.kind === "Own") mode.images.update((shown) => [{ ...image, isPremium: false }, ...shown]);
}

/** Puts the image first in the recent list, here and on the server. An overlay is in none. */
export function addRecent(state: ImageSearchState, image: Image): void {
  if (!state.recent) return;
  state.recentList.update((list) => {
    const at = list.findIndex((other) => isSameImage(other, image));
    return [{ ...image }, ...list.filter((_, position) => position !== at)].slice(0, RECENT_COUNT);
  });
  // Not a task of the loader, which a search may be using.
  void api.withAuth("image.recent.Put", {}, { id: image.id, library: image.lib, kind: image.kind, used_as: usedAs(state) }).then(undefined, handleCrash);
}

/** Uploads the file in the size of what is searched for, and selects it. */
export function uploadFile(state: ImageSearchState, file: File): void {
  if (!isMaybeImage(file)) {
    toastError(STR_NOT_AN_IMAGE);
    return;
  }
  loadHolding(state, state.loader, async (run) => {
    // Unlike every other request, a dropped upload is not aborted: the server still creates the image, and nothing here
    // reads the answer (frontend/apps/crates/utils/src/fetch.rs:388-450 awaits the plain fetch promise).
    const client: Pick<Client, "uploadFileWithAuthAbortable"> = { uploadFileWithAuthAbortable: (...request) => run(api.uploadFileWithAuthAbortable(...request)) };
    const size = state.options.kind === "Sticker" ? "Sticker" : "Background";
    const uploaded = await run(uploadUserImage(size, file, null, client));
    if (uploaded.ok) {
      const image = { id: uploaded.value, lib: "User", kind: file.type === "image/gif" ? "gif" : "png" } as const;
      addOwn(state, image);
      setSelected(state, image);
    } else if (uploaded.error === "Aborted") logInfo("aborted!");
    else {
      logError("got error!", uploaded.error);
      // A file that is too large has had its message.
      if (uploaded.error !== "TooLarge") toastError(STR_UPLOAD_FAILED);
    }
  });
}

/** The end of the results was reached: the next page of the library or of the user's own images, if there is one. */
export function loadNextPage(state: ImageSearchState): void {
  if (state.searchMode.get().kind === "Web") return;
  if (state.nextPage === "End") {
    logInfo("End, not loading more");
    return;
  }
  logInfo(`Loading page ${"page" in state.nextPage ? state.nextPage.page : state.nextPage.after}`);
  search(state, state.nextPage);
}
