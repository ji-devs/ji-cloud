// What the asset editor page does (frontend/apps/crates/entry/asset/edit/src/edit/actions/*.rs).
//
// Owns: loading the draft into the record and the spots, changing the page's route and its URL, dismissing the
// onboarding video, and the messages of a module editor frame that concern the page.
// Consumers: asset-edit.tsx, sidebar/, course/, publish/, assess-review/. Cases: actions.test.ts, assets.test.ts.
import {
  STORAGE_KEY_ONBOARDING,
  STORAGE_VALUE_HIDDEN,
  type ApiResult,
  type AssetEditRoute,
  type Client,
  type CourseEditRoute,
  type CourseResponse,
  type EmptyError,
  type JigEditRoute,
  type JigId,
  type JigResponse,
  type ModuleToAssetEditorMessage,
  type PlaylistEditRoute,
  type PlaylistResponse,
  type ResourceEditRoute,
  type Route,
} from "../../../../contract/index";
import { addCover } from "../../../../lib/asset";
import { assetIdUuid, routeAssetIdToAssetId } from "../../../../lib/asset-id";
import { rethrowIfCrash, unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { pushState, replaceWith, routeFromUrl, routeToString } from "../../../../lib/routes";
import { getLocalStorage } from "../../../../lib/storage";
import { createItemSpot, createSpot, editedAsset, type AssetEditState } from "./state";

// ---------- load ----------

const HTTP_NOT_FOUND = 404;

/** load_jig */
export function loadJig(client: Client, jigId: JigId): Promise<ApiResult<JigResponse, EmptyError>> {
  return client.withAuth("jig.GetDraft", { jig_id: jigId });
}

/**
 * get_jig_spots: the spots become the JIG's modules and an empty spot after them. It replaces the list, because it also
 * runs when the JIG is loaded again into an open editor (an Assess & Review save).
 */
export function getJigSpots(state: AssetEditState, jig: JigResponse): void {
  const { modules } = jig.jigData;
  const spots = modules.map((module) => createSpot(module));
  if (modules[0]?.kind !== "Cover") spots.unshift(createSpot(null));
  spots.push(createSpot(null));
  state.spots.set(spots);
}

/** get_playlist_spots: the cover, the live JIGs, and an empty spot after them. */
async function getPlaylistSpots(state: AssetEditState, playlist: PlaylistResponse): Promise<void> {
  const { client } = state.deps;
  const answers = await Promise.all(playlist.playlistData.items.map((jigId) => client.withAuthStatus("jig.GetLive", { jig_id: jigId })));
  const jigs = answers.flatMap(({ result, status }) => {
    // A JIG that is gone is left out. Any other failure crashes the page: the next save would lose the JIG.
    if (status === HTTP_NOT_FOUND) return [];
    return [createItemSpot({ jig: unwrapOkJi(result) })];
  });
  const spots = [createItemSpot({ cover: unwrapJi(playlist.playlistData.cover) }), ...jigs];
  spots.push(createSpot(null));
  state.spots.update((current) => [...current, ...spots]);
}

/** get_course_spots: the cover and the units, without an empty spot after them. */
function getCourseSpots(state: AssetEditState, course: CourseResponse): void {
  const { cover, units } = course.courseData;
  const spots = [createItemSpot({ cover: unwrapJi(cover) }), ...units.map((unit) => createItemSpot({ unit }))];
  state.spots.update((current) => [...current, ...spots]);
}

/** An older asset may never have got a cover, which its editor needs: it gets one now, and is asked for again. */
async function loadWithCover<T>(client: Client, parent: Parameters<typeof addCover>[0], get: () => Promise<ApiResult<T, EmptyError>>, coverOf: (asset: T) => unknown): Promise<T> {
  const asset = unwrapOkJi(await get());
  if (coverOf(asset) !== null) return asset;
  await addCover(parent, client);
  return unwrapOkJi(await get());
}

/** load_data: the spots, then the record. A failed request crashes the page. A resource has no sidebar and no spots. */
export async function loadData(state: AssetEditState): Promise<void> {
  const { asset } = state;
  const { client } = state.deps;
  switch (asset.kind) {
    case "jig": {
      const jig = unwrapOkJi(await loadJig(client, asset.id));
      getJigSpots(state, jig);
      asset.fill(jig);
      break;
    }
    case "playlist": {
      const playlist = await loadWithCover(client, { playlistId: asset.id }, () => client.withAuth("playlist.GetDraft", { playlist_id: asset.id }), ({ playlistData }) => playlistData.cover);
      await getPlaylistSpots(state, playlist);
      asset.fill(playlist);
      break;
    }
    case "resource":
      asset.fill(await loadWithCover(client, { resourceId: asset.id }, () => client.withAuth("resource.GetDraft", { resource_id: asset.id }), ({ resourceData }) => resourceData.cover));
      break;
    case "course": {
      const course = await loadWithCover(client, { courseId: asset.id }, () => client.withAuth("course.GetDraft", { course_id: asset.id }), ({ courseData }) => courseData.cover);
      getCourseSpots(state, course);
      asset.fill(course);
      break;
    }
  }
  state.isLoaded.set(true);
}

// ---------- routes ----------

/** The URL changes, without a load. A page that is already open gets no second step in the browser's history. */
export function pushRoute(route: AssetEditRoute): void {
  const next: Route = { Asset: { Edit: route } };
  if (routeToString(next) !== window.location.pathname) pushState(next);
}

/** The page and the URL change, in the order every caller has them. */
export function goToRoute(state: AssetEditState, route: AssetEditRoute): void {
  state.route.set(route);
  pushRoute(route);
}

/** The same in place of the open page, which is gone: Back does not return to it. */
export function replaceRoute(state: AssetEditState, route: AssetEditRoute): void {
  state.route.set(route);
  replaceWith({ Asset: { Edit: route } });
}

/** Back or Forward in the browser: the page of the URL opens, without a load. */
export function onBrowserStep(state: AssetEditState): void {
  const route = routeFromUrl(window.location.href);
  if (typeof route !== "object" || !("Asset" in route) || typeof route.Asset !== "object" || !("Edit" in route.Asset)) return;
  if (assetIdUuid(routeAssetIdToAssetId(editedAsset(route.Asset.Edit))) === state.asset.id) state.route.set(route.Asset.Edit);
}

/** set_route_jig: the page changes, the URL does not. Like the other three, a crash for an asset of another type. */
export function setRouteJig(state: AssetEditState, route: JigEditRoute): void {
  state.route.set({ Jig: [state.jigId, route] });
}

export function setRoutePlaylist(state: AssetEditState, route: PlaylistEditRoute): void {
  state.route.set({ Playlist: [state.playlistId, route] });
}

export function setRouteResource(state: AssetEditState, route: ResourceEditRoute): void {
  state.route.set({ Resource: [state.resourceId, route] });
}

export function setRouteCourse(state: AssetEditState, route: CourseEditRoute): void {
  state.route.set({ Course: [state.courseId, route] });
}

/** Route::push_state of a page of this JIG. */
export function pushRouteJig(state: AssetEditState, route: JigEditRoute): void {
  pushRoute({ Jig: [state.jigId, route] });
}

/** Both, in the order every caller has them. */
export function goToRouteJig(state: AssetEditState, route: JigEditRoute): void {
  goToRoute(state, { Jig: [state.jigId, route] });
}

/** navigate_to_publish: a resource is published on its landing page. */
export function navigateToPublish(state: AssetEditState): void {
  const { asset } = state;
  switch (asset.kind) {
    case "jig":
      return goToRoute(state, { Jig: [asset.id, "Publish"] });
    case "playlist":
      return goToRoute(state, { Playlist: [asset.id, "Publish"] });
    case "resource":
      return goToRoute(state, { Resource: [asset.id, "Landing"] });
    case "course":
      return goToRoute(state, { Course: [asset.id, "Publish"] });
  }
}

// ---------- the rest ----------

/** set_permanently_closed: a storage that refuses the write is ignored. */
export function closeOnboardingForGood(state: AssetEditState): void {
  const storage = unwrapOkJi(getLocalStorage());
  try {
    storage.setItem(STORAGE_KEY_ONBOARDING, STORAGE_VALUE_HIDDEN);
  } catch (error) {
    rethrowIfCrash(error);
  }
  state.showOnboarding.setNeq(false);
}

/** on_iframe_message */
export function onAssetEditorMessage(state: AssetEditState, message: ModuleToAssetEditorMessage): void {
  switch (message) {
    case "Publish":
      navigateToPublish(state);
      break;
    case "OpenQuestionBank":
      if (state.asset.kind === "jig" && state.asset.assessReview.get() !== null) goToRouteJig(state, "QuestionBank");
      break;
  }
}
