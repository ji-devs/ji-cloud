// The gallery's requests for each asset type
// (frontend/apps/crates/entry/asset/edit/src/gallery/actions/{jig,resource,playlist,course}_actions.rs).
//
// A Rust function returned Err(()) for every failure; here the failure is `undefined`, or `false` for a delete.
// `step` is the loader's: nothing after an `await step(...)` runs once the task is replaced.
import type { Asset, AssetId, AssetType, Client } from "../../../../contract/index";
import type { Run } from "../../../../lib/async-loader";
import { sideEffectStatusCode } from "../../../../lib/side-effect-status-code";
import { dialogLimit } from "../../../../ui/paywall-dialog/paywall-dialog";

export interface AssetPage {
  readonly assets: readonly Asset[];
  readonly total: number;
}

const STR_CLONE_LIMIT = "Wanting to create more than 3 JIGs? Upgrade to Pro to create UNLIMITED JIGs.";

function publishedFilter(isPublished: boolean | undefined): { isPublished?: boolean } {
  return isPublished === undefined ? {} : { isPublished };
}

/** load_jigs, load_resources, load_playlists, load_courses. */
export async function browse(
  step: Run,
  client: Client,
  assetType: AssetType,
  page: number,
  isPublished: boolean | undefined,
): Promise<AssetPage | undefined> {
  const query = { ...publishedFilter(isPublished), authorId: "me", page, draftOrLive: "draft" } as const;
  switch (assetType) {
    case "jig": {
      const answer = await step(client.withAuth("jig.Browse", {}, query));
      return answer.ok ? { assets: answer.value.jigs.map((jig) => ({ jig })), total: answer.value.totalJigCount } : undefined;
    }
    case "resource": {
      const answer = await step(client.withAuth("resource.Browse", {}, query));
      return answer.ok
        ? { assets: answer.value.resources.map((resource) => ({ resource })), total: answer.value.totalResourceCount }
        : undefined;
    }
    case "playlist": {
      const answer = await step(client.withAuth("playlist.Browse", {}, query));
      return answer.ok
        ? { assets: answer.value.playlists.map((playlist) => ({ playlist })), total: answer.value.totalPlaylistCount }
        : undefined;
    }
    case "course": {
      const answer = await step(client.withAuth("course.Browse", {}, query));
      return answer.ok ? { assets: answer.value.courses.map((course) => ({ course })), total: answer.value.totalCourseCount } : undefined;
    }
  }
}

/** search_jigs, search_resources, search_playlists, search_courses. */
export async function search(
  step: Run,
  client: Client,
  assetType: AssetType,
  q: string,
  page: number,
  isPublished: boolean | undefined,
): Promise<AssetPage | undefined> {
  const query = { q, ...publishedFilter(isPublished), authorId: "me", page } as const;
  switch (assetType) {
    case "jig": {
      const answer = await step(client.withAuth("jig.Search", {}, query));
      return answer.ok ? { assets: answer.value.jigs.map((jig) => ({ jig })), total: answer.value.totalJigCount } : undefined;
    }
    case "resource": {
      const answer = await step(client.withAuth("resource.Search", {}, query));
      return answer.ok ? { assets: answer.value.resources.map((resource) => ({ resource })), total: answer.value.totalResourceCount } : undefined;
    }
    case "playlist": {
      const answer = await step(client.withAuth("playlist.Search", {}, query));
      return answer.ok ? { assets: answer.value.playlists.map((playlist) => ({ playlist })), total: answer.value.totalPlaylistCount } : undefined;
    }
    case "course": {
      const answer = await step(client.withAuth("course.Search", {}, query));
      return answer.ok ? { assets: answer.value.courses.map((course) => ({ course })), total: answer.value.totalCourseCount } : undefined;
    }
  }
}

/** copy_jig, copy_resource, copy_playlist, copy_course: clones the asset and fetches the copy's draft. */
export async function copy(step: Run, client: Client, id: AssetId): Promise<Asset | undefined> {
  if ("jigId" in id) {
    const { result, status } = await step(client.withAuthStatus("jig.Clone", { jig_id: id.jigId }));
    if (status === 402) {
      dialogLimit(STR_CLONE_LIMIT);
      return undefined;
    }
    await step(sideEffectStatusCode(status));
    if (!result.ok) return undefined;
    const draft = await step(client.withAuth("jig.GetDraft", { jig_id: result.value.id }));
    return draft.ok ? { jig: draft.value } : undefined;
  }
  if ("resourceId" in id) {
    const clone = await step(client.withAuth("resource.Clone", { resource_id: id.resourceId }));
    if (!clone.ok) return undefined;
    const draft = await step(client.withAuth("resource.GetDraft", { resource_id: clone.value.id }));
    return draft.ok ? { resource: draft.value } : undefined;
  }
  if ("playlistId" in id) {
    const clone = await step(client.withAuth("playlist.Clone", { playlist_id: id.playlistId }));
    if (!clone.ok) return undefined;
    const draft = await step(client.withAuth("playlist.GetDraft", { playlist_id: clone.value.id }));
    return draft.ok ? { playlist: draft.value } : undefined;
  }
  const clone = await step(client.withAuth("course.Clone", { course_id: id.courseId }));
  if (!clone.ok) return undefined;
  const draft = await step(client.withAuth("course.GetDraft", { course_id: clone.value.id }));
  return draft.ok ? { course: draft.value } : undefined;
}

/** delete_jig, delete_resource, delete_playlist, delete_course: whether it was deleted. */
export async function remove(step: Run, client: Client, id: AssetId): Promise<boolean> {
  if ("jigId" in id) return (await step(client.withAuth("jig.Delete", { jig_id: id.jigId }))).ok;
  if ("resourceId" in id) return (await step(client.withAuth("resource.Delete", { resource_id: id.resourceId }))).ok;
  if ("playlistId" in id) return (await step(client.withAuth("playlist.Delete", { playlist_id: id.playlistId }))).ok;
  return (await step(client.withAuth("course.Delete", { course_id: id.courseId }))).ok;
}
