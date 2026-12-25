// Loading and unliking the liked assets (frontend/apps/crates/entry/user/src/likes/liked_section/actions).
// Cases: likes.test.tsx.
import type { Asset, Client, EmptyError, FetchError, Result } from "../../../contract/index";
import { api } from "../../../lib/api";
import type { Run } from "../../../lib/async-loader";
import { handleCrash } from "../../../lib/crash";
import { assetId } from "../../../ui/asset-card/asset-fields";
import { toastOnErr } from "../../../ui/toasts/toasts";
import type { LikedSectionState, LikesState } from "./state";

interface LikedPage {
  readonly assets: readonly Asset[];
  readonly total: number;
}

type Answer = Result<LikedPage, FetchError<EmptyError>>;

const pageOf = <T>(answer: Result<T, FetchError<EmptyError>>, read: (value: T) => LikedPage): Answer => (answer.ok ? { ok: true, value: read(answer.value) } : answer);

async function fetchPage({ kind, nextPage }: LikedSectionState, client: Client): Promise<Answer> {
  const query = { page: nextPage.get() };
  switch (kind) {
    case "jig":
      return pageOf(await client.withAuth("jig.ListLiked", {}, query), ({ jigs, totalJigCount }) => ({ assets: jigs.map((jig) => ({ jig })), total: totalJigCount }));
    case "resource":
      return pageOf(await client.withAuth("resource.ListLiked", {}, query), ({ resources, totalResourceCount }) => ({
        assets: resources.map((resource) => ({ resource })),
        total: totalResourceCount,
      }));
    case "playlist":
      return pageOf(await client.withAuth("playlist.ListLiked", {}, query), ({ playlists, totalPlaylistCount }) => ({
        assets: playlists.map((playlist) => ({ playlist })),
        total: totalPlaylistCount,
      }));
  }
}

/** Unique within a section, whose assets are all of one type. */
const uuidOf = (asset: Asset): string | undefined => Object.values(assetId(asset))[0];

/** A failure is a toast, and the same page is asked for the next time. */
function addPage(section: LikedSectionState, answer: Answer): void {
  const page = toastOnErr(answer);
  if (!page.ok) return;
  const { assets } = page.value;
  if (section.nextPage.get() === 0) section.pageSize.set(assets.length);
  // Of a page that shifted since, only what is not there yet.
  section.list.update((list) => [...list, ...assets.filter((asset) => !list.some((liked) => uuidOf(liked) === uuidOf(asset)))]);
  section.total.set(page.value.total);
  section.nextPage.update((next) => next + 1);
}

/** The first pages, all three at once. */
export function loadData({ jigs, resources, playlists }: LikesState): void {
  const load = async (section: LikedSectionState): Promise<void> => addPage(section, await fetchPage(section, api));
  void Promise.resolve()
    .then(() => Promise.all([load(jigs), load(resources), load(playlists)]))
    .then(undefined, handleCrash);
}

export function loadMore(section: LikedSectionState): void {
  section.loader.load(async (run: Run, client) => addPage(section, await run(fetchPage(section, client))));
}

/** A second click while it is sent, on the menu that is still open, does nothing. */
export function unlike(section: LikedSectionState, asset: Asset): void {
  const uuid = uuidOf(asset);
  if (uuid === undefined || section.unliking.has(uuid)) return;
  section.unliking.add(uuid);
  const send = async (): Promise<void> => {
    const id = assetId(asset);
    let answer: Result<null, FetchError<EmptyError>> | undefined;
    if ("jigId" in id) answer = await api.withAuth("jig.Unlike", { jig_id: id.jigId });
    else if ("resourceId" in id) answer = await api.withAuth("resource.Unlike", { resource_id: id.resourceId });
    else if ("playlistId" in id) answer = await api.withAuth("playlist.Unlike", { playlist_id: id.playlistId });
    if (answer !== undefined && !toastOnErr(answer).ok) return;
    section.list.update((list) => list.filter((liked) => uuidOf(liked) !== uuid));
    section.total.update((total) => total - 1);
    // The server's list is shorter by one: the page with the first asset that is not loaded yet comes earlier.
    section.nextPage.set(Math.floor(section.list.get().length / Math.max(section.pageSize.get(), 1)));
  };
  void send()
    .finally(() => section.unliking.delete(uuid))
    .then(undefined, handleCrash);
}
