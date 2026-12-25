// Test support of the curation and featured pages: made-up assets of the four types.
import { fixtures, type CourseResponse, type JigResponse, type MetadataResponse, type PlaylistResponse, type ResourceResponse } from "../../../contract/index";

export const uuid = (at: number): string => `00000000-0000-4000-8000-${String(at).padStart(12, "0")}`;

const SHARED = {
  publishedAt: "2024-05-01T12:30:00Z",
  creatorId: uuid(2),
  authorId: uuid(2),
  authorName: "Mira Master",
  likes: 4,
  liveUpToDate: true,
} as const;
const DATA = {
  draftOrLive: "live",
  language: "en",
  description: "",
  lastEdited: null,
  privacyLevel: "public",
  otherKeywords: "",
  translatedKeywords: "",
  translatedDescription: {},
  cover: null,
} as const;
const ADMIN_DATA = { rating: null, blocked: false, curated: false, premium: false } as const;
const LISTS = { ageRanges: [], affiliations: [], categories: [], additionalResources: [], createdAt: "2024-01-01T00:00:00Z", locked: false };

export function makeJig(at: number, displayName: string, data: Partial<JigResponse["jigData"]> = {}): JigResponse {
  const jig = fixtures.jigResponse;
  return { ...jig, id: uuid(at), jigData: { ...jig.jigData, displayName, language: "en", ageRanges: [uuid(71), uuid(79)], ...data }, adminData: { ...jig.adminData, rating: null } };
}

export function makePlaylist(at: number, displayName: string): PlaylistResponse {
  return {
    ...SHARED,
    id: uuid(at),
    plays: 3,
    isLiked: false,
    playlistData: { ...DATA, ...LISTS, displayName, items: [] },
    adminData: { ...ADMIN_DATA, requiresSignature: false },
    shareUrl: "",
    studentShareUrl: "",
  };
}

export function makeResource(at: number, displayName: string, links: readonly string[]): ResourceResponse {
  const additionalResources = links.map((link) => ({ id: uuid(60), displayName: "", resourceTypeId: uuid(70), link }));
  return { ...SHARED, id: uuid(at), views: 5, isLiked: false, resourceData: { ...DATA, ...LISTS, displayName, additionalResources }, adminData: ADMIN_DATA };
}

export function makeCourse(at: number, displayName: string): CourseResponse {
  return {
    ...SHARED,
    id: uuid(at),
    plays: 0,
    courseData: { ...DATA, displayName, duration: null, categories: [], additionalResources: [], units: [] },
    adminData: { ...ADMIN_DATA, requiresSignature: false },
    shareUrl: "",
    studentShareUrl: "",
  };
}

const TIMES = { created_at: "2024-01-01T00:00:00Z", updated_at: null } as const;

export const METADATA: MetadataResponse = {
  image_styles: [],
  animation_styles: [],
  age_ranges: [
    { id: uuid(71), display_name: "Kindergarten", short_display_name: "K", ...TIMES },
    { id: uuid(72), display_name: "Grade 1", short_display_name: "1", ...TIMES },
  ],
  affiliations: [{ id: uuid(75), display_name: "Reform", ...TIMES }],
  resource_types: [{ id: uuid(70), display_name: "Lesson plan", ...TIMES }],
  subjects: [],
  image_tags: [],
};
