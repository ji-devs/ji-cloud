// Test support of the home page: one asset of each type, and a client that answers from a table.
import { flush } from "solid-js";
import { fixtures, type JigResponse, type PlaylistResponse, type ResourceResponse } from "../../../contract/index";

export const AUTHOR_ID = "00000000-0000-4000-8000-0000000000e1";

const { modules: _modules, ...data } = fixtures.jigResponse.jigData;
const common = {
  publishedAt: null,
  creatorId: AUTHOR_ID,
  authorId: AUTHOR_ID,
  authorName: "Rina Levi",
  likes: 0,
  liveUpToDate: true,
  isLiked: false,
  shareUrl: "https://pages.test/share",
  studentShareUrl: "https://pages.test/student",
  adminData: { ...fixtures.jigResponse.adminData },
};

export function makeJig(id = "00000000-0000-4000-8000-0000000000a1", jig: Partial<JigResponse> = {}): JigResponse {
  return { ...fixtures.jigResponse, authorId: AUTHOR_ID, authorName: "Rina Levi", id, ...jig };
}

export function makePlaylist(playlist: Partial<PlaylistResponse> = {}): PlaylistResponse {
  return { ...common, id: "00000000-0000-4000-8000-0000000000b1", plays: 0, playlistData: { ...data, displayName: "Playlist", cover: null, items: [] }, ...playlist };
}

export function makeResource(link: string | null, resource: Partial<ResourceResponse> = {}): ResourceResponse {
  const additionalResources = link === null ? [] : [{ id: "r1", displayName: "A sheet", resourceTypeId: "type-1", link }];
  return { ...common, id: "00000000-0000-4000-8000-0000000000c1", views: 0, resourceData: { ...data, displayName: "Resource", cover: null, additionalResources }, ...resource };
}

export interface FakeApi {
  /** [endpoint, path, request] of every request, in order. */
  readonly calls: unknown[][];
  /** The answers by endpoint; an endpoint without one fails. */
  answers: Record<string, unknown>;
}

export function answerOf(fake: FakeApi): (key: string, ...rest: unknown[]) => Promise<unknown> {
  return (key, ...rest) => {
    fake.calls.push([key, ...rest]);
    const value = fake.answers[key];
    return Promise.resolve(value === undefined ? { ok: false, error: { kind: "Connection" } } : { ok: true, value });
  };
}

export async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 5));
  flush();
}
