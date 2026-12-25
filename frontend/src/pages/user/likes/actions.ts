// Loading and unliking the liked assets (frontend/apps/crates/entry/user/src/likes/liked_section/actions).
// Cases: likes.test.tsx.
import type { Asset, Client, EmptyError, FetchError, Result } from "../../../contract/index";
import { api } from "../../../lib/api";
import type { Run } from "../../../lib/async-loader";
import { handleCrash, unwrapOkJi } from "../../../lib/crash";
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

/** A failure is a toast, and the same page is asked for the next time. */
function addPage(section: LikedSectionState, answer: Answer): void {
  const page = toastOnErr(answer);
  if (!page.ok) return;
  section.list.update((list) => [...list, ...page.value.assets]);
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

/**
 * Legacy behavior: the pages count on the server's list, so after unliking some of the loaded assets the next page skips as
 * many (liked_section/actions/mod.rs:51-52, PB-Q-user-account-31).
 */
export function loadMore(section: LikedSectionState): void {
  section.loader.load(async (run: Run, client) => addPage(section, await run(fetchPage(section, client))));
}

/** Unique within a section, whose assets are all of one type. */
const uuidOf = (asset: Asset): string | undefined => Object.values(assetId(asset))[0];

/** Legacy behavior: a failure is a crash without a message (liked_section/actions/jig_actions.rs:45-47, PB-Q-user-account-29). */
export function unlike(section: LikedSectionState, asset: Asset): void {
  const send = async (): Promise<void> => {
    const id = assetId(asset);
    if ("jigId" in id) unwrapOkJi(await api.withAuth("jig.Unlike", { jig_id: id.jigId }));
    else if ("resourceId" in id) unwrapOkJi(await api.withAuth("resource.Unlike", { resource_id: id.resourceId }));
    else if ("playlistId" in id) unwrapOkJi(await api.withAuth("playlist.Unlike", { playlist_id: id.playlistId }));
    // A page that shifted meanwhile can have brought the same asset twice: both cards go.
    section.list.update((list) => list.filter((liked) => uuidOf(liked) !== uuidOf(asset)));
    section.total.update((total) => total - 1);
  };
  void send().then(undefined, handleCrash);
}
