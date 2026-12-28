// Test support of the playlist and course players: their records, from the generated JIG fixture's shared fields.
import { fixtures, type CourseResponse, type CourseUnit, type JigId, type JigResponse, type PlaylistResponse } from "../../../contract/index";
import { makeJig } from "./jig/testing";

const { jigResponse } = fixtures;
const common = {
  publishedAt: null,
  creatorId: null,
  authorId: null,
  authorName: "Ann",
  likes: 0,
  plays: 0,
  liveUpToDate: true,
  shareUrl: "https://pages.test/share",
  studentShareUrl: "https://pages.test/student",
};
const data = {
  draftOrLive: "live",
  language: "en",
  lastEdited: null,
  privacyLevel: jigResponse.jigData.privacyLevel,
  otherKeywords: "",
  translatedKeywords: "",
  translatedDescription: {},
  cover: null,
  categories: [],
  additionalResources: [],
} as const;
const adminData = { rating: null, blocked: false, curated: false, premium: false, requiresSignature: true, featured: false };

export const COURSE_ID = "00000000-0000-4000-8000-0000000000c0";
export const PLAYLIST_ID = "00000000-0000-4000-8000-0000000000d0";

export function makeUnit(at: number, unit: Partial<CourseUnit> = {}): CourseUnit {
  return { id: `00000000-0000-4000-8000-0000000001${String(at).padStart(2, "0")}`, displayName: `Unit ${at + 1}`, description: `About ${at + 1}`, link: "https://example.org/", ...unit };
}

export function makeCourse(units: readonly CourseUnit[], admin: Partial<CourseResponse["adminData"]> = {}): CourseResponse {
  return { ...common, id: COURSE_ID, courseData: { ...data, translatedDescription: {}, displayName: "Course", description: "What it is", duration: null, categories: [], additionalResources: [], units: [...units] }, adminData: { ...adminData, ...admin } };
}

export function makePlaylist(items: readonly JigId[], admin: Partial<PlaylistResponse["adminData"]> = {}): PlaylistResponse {
  return {
    ...common,
    id: PLAYLIST_ID,
    isLiked: false,
    playlistData: { ...data, displayName: "Playlist", description: "What it is", ageRanges: [], affiliations: [], categories: [], additionalResources: [], items: [...items] },
    adminData: { ...adminData, ...admin },
  };
}

export function namedJig(id: JigId, displayName: string): JigResponse {
  return makeJig(["Cover"], { displayName, description: "" }, { id });
}
