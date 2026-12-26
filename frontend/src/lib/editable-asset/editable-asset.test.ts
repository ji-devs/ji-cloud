import { flush } from "solid-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fixtures, type CourseResponse, type JigResponse, type LiteModule, type PlaylistResponse, type ResourceResponse } from "../../contract/index";
import { api } from "../api";
import { PANIC_MESSAGE_HTML, PanicError } from "../crash";
import {
  asJig,
  EditableCourse,
  EditableJig,
  EditablePlaylist,
  EditableResource,
  editableAssetAffiliations,
  editableAssetAgeRanges,
  editableAssetFromId,
  editableAssetId,
  fillFromAsset,
} from "./index";

vi.mock("../api", () => ({ api: { withAuth: vi.fn(() => Promise.resolve({ ok: true, value: null })) } }));

const ID = "00000000-0000-4000-8000-0000000000c1";
const MODULE: LiteModule = { id: "m1", stable_id: "s1", kind: "Memory", is_complete: true };

const JIG: JigResponse = {
  ...fixtures.jigResponse,
  id: ID,
  authorName: "Author",
  likes: 4,
  plays: 5,
  jigData: {
    ...fixtures.jigResponse.jigData,
    createdAt: "2024-01-02T03:04:05Z",
    displayName: "Name",
    description: "Description",
    language: "he",
    modules: [MODULE, { ...MODULE, id: "m2", kind: "Cover" }],
    ageRanges: ["a1", "a2"],
    affiliations: ["f1"],
    categories: ["c1"],
    defaultPlayerSettings: { direction: "rtl", scoring: true, dragAssist: true },
    theme: "Chalkboard",
    audioBackground: null,
    audioEffects: { feedbackPositive: ["keys"], feedbackNegative: ["bang", "buzz"] },
    privacyLevel: "unlisted",
    otherKeywords: "words",
  },
  adminData: { ...fixtures.jigResponse.adminData, rating: "two", blocked: true, premium: true, requiresSignature: false },
};

const COMMON = { id: ID, publishedAt: "2024-02-03T00:00:00Z", creatorId: null, authorId: null, authorName: "Author", likes: 1, liveUpToDate: true };
const DATA = {
  draftOrLive: "draft",
  displayName: "Name",
  language: "he",
  description: "Description",
  lastEdited: null,
  privacyLevel: "private",
  otherKeywords: "words",
  translatedKeywords: "",
  translatedDescription: {},
  cover: MODULE,
  categories: ["c1"],
  additionalResources: [],
} as const;
const PLAYLIST: PlaylistResponse = {
  ...COMMON,
  plays: 2,
  isLiked: false,
  shareUrl: "",
  studentShareUrl: "",
  playlistData: { ...DATA, categories: ["c1"], additionalResources: [], ageRanges: ["a1"], affiliations: ["f1"], items: ["j1", "j2"] },
  adminData: { rating: null, blocked: false, curated: false, premium: true, requiresSignature: false },
};
const RESOURCE: ResourceResponse = {
  ...COMMON,
  views: 7,
  isLiked: false,
  resourceData: {
    ...DATA,
    categories: ["c1"],
    ageRanges: ["a1"],
    affiliations: ["f1"],
    createdAt: "2024-01-02T03:04:05Z",
    locked: false,
    additionalResources: [{ id: "r1", displayName: "Link", resourceTypeId: "t1", link: "https://example.org" }],
  },
  adminData: { rating: "three", blocked: false, curated: false, premium: false },
};
const COURSE: CourseResponse = {
  ...COMMON,
  plays: 2,
  shareUrl: "",
  studentShareUrl: "",
  courseData: { ...DATA, categories: ["c1"], additionalResources: [], duration: 90, units: [] },
  adminData: { rating: "one", blocked: false, curated: false, premium: false, requiresSignature: true },
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  return () => {
    document.body.innerHTML = "";
  };
});

describe("EditableJig", () => {
  it("takes the first module as the cover, whatever its kind", () => {
    expect(EditableJig.fromResponse(JIG).cover.get()).toEqual(MODULE);
  });

  it("an id alone gives Rust's defaults, and requires a signature", () => {
    const jig = EditableJig.fromId(ID);
    expect(jig.toUpdateRequest()).toEqual({
      displayName: "",
      language: "",
      categories: [],
      ageRanges: [],
      affiliations: [],
      description: "",
      defaultPlayerSettings: { direction: "ltr", scoring: false, dragAssist: false },
      theme: "Blank",
      audioBackground: null,
      audioEffects: { feedbackPositive: [], feedbackNegative: [] },
      privacyLevel: "public",
      otherKeywords: "",
    });
    expect(jig.toUpdateAdminDataRequest()).toEqual({ blocked: false, premium: false, requiresSignature: true });
    expect([jig.createdAt, jig.authorName]).toEqual(["1970-01-01T00:00:00Z", null]);
  });

  it("fill sets every field but the author and the creation time", () => {
    const jig = EditableJig.fromId(ID);
    jig.fill(JIG);
    const loaded = EditableJig.fromResponse(JIG);
    expect(jig.toUpdateRequest()).toEqual(loaded.toUpdateRequest());
    expect(jig.toUpdateAdminDataRequest()).toEqual({ rating: "two", blocked: true, premium: true, requiresSignature: false });
    expect([jig.likes.get(), jig.plays.get(), jig.modules.get().length]).toEqual([4, 5, 2]);
    expect(jig.authorName).toBeNull();
    expect(loaded.authorName).toBe("Author");
    expect(loaded.createdAt).toBe("2024-01-02T03:04:05Z");
  });

  it("the draft request in the bytes of the generated request type, without the additional resources", () => {
    expect(JSON.stringify(EditableJig.fromResponse(JIG).toUpdateRequest())).toBe(
      '{"displayName":"Name","language":"he","categories":["c1"],"ageRanges":["a1","a2"],"affiliations":["f1"],"description":"Description",' +
        '"defaultPlayerSettings":{"direction":"rtl","scoring":true,"dragAssist":true},"theme":"Chalkboard","audioBackground":null,' +
        '"audioEffects":{"feedbackPositive":["keys"],"feedbackNegative":["bang","buzz"]},"privacyLevel":"unlisted","otherKeywords":"words"}',
    );
  });

  it("deepClone shares nothing that can change", () => {
    const jig = EditableJig.fromResponse(JIG);
    const clone = jig.deepClone();
    expect(clone.toUpdateRequest()).toEqual(jig.toUpdateRequest());
    clone.displayName.set("Other");
    clone.ageRanges.get().add("a3");
    clone.modules.get().pop();
    expect(jig.displayName.get()).toBe("Name");
    expect(jig.ageRanges.get().size).toBe(2);
    expect(jig.modules.get()).toHaveLength(2);
    expect([clone.id, clone.authorName, clone.createdAt]).toEqual([jig.id, jig.authorName, jig.createdAt]);
  });
});

describe("the other types", () => {
  it("playlist: no items in the request", () => {
    const playlist = EditablePlaylist.fromId(ID);
    playlist.fill(PLAYLIST);
    expect(playlist.items.get()).toEqual(["j1", "j2"]);
    expect(JSON.stringify(playlist.toUpdateRequest())).toBe(
      '{"displayName":"Name","description":"Description","language":"he","privacyLevel":"private","otherKeywords":"words","categories":["c1"],"ageRanges":["a1"],"affiliations":["f1"]}',
    );
    expect(playlist.toUpdateAdminDataRequest()).toEqual({ blocked: false, premium: true, requiresSignature: false });
    playlist.rating.set("one");
    expect(playlist.toUpdateAdminDataRequest()).toMatchObject({ rating: "one" });
    playlist.rating.set(null);
    expect(playlist.toUpdateAdminDataRequest()).toMatchObject({ rating: null });
  });

  it("resource: no signature flag; resourceSignal is the first additional resource and logs their number", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const resource = EditableResource.fromId(ID);
    expect(resource.resourceSignal()).toBeNull();
    resource.fill(RESOURCE);
    flush();
    expect(resource.resourceSignal()).toEqual(RESOURCE.resourceData.additionalResources[0]);
    expect(info.mock.calls).toEqual([["0"], ["1"]]);
    expect(JSON.stringify(resource.toUpdateRequest())).toBe(
      '{"displayName":"Name","language":"he","categories":["c1"],"ageRanges":["a1"],"affiliations":["f1"],"description":"Description","privacyLevel":"private","otherKeywords":"words"}',
    );
    expect(resource.toUpdateAdminDataRequest()).toEqual({ rating: "three", blocked: false, premium: false });
    resource.rating.set(null);
    expect(resource.toUpdateAdminDataRequest()).toEqual({ rating: null, blocked: false, premium: false });
    expect(resource.deepClone().views.get()).toBe(7);
  });

  it("course: the duration is filled and sent, 0 for none", () => {
    const course = EditableCourse.fromId(ID);
    course.fill(COURSE);
    expect(course.duration.get()).toBe(90);
    expect(EditableCourse.fromResponse(COURSE).deepClone().duration.get()).toBe(90);
    expect(JSON.stringify(course.toUpdateRequest())).toBe('{"displayName":"Name","description":"Description","duration":90,"language":"he","privacyLevel":"private","categories":["c1"]}');
    course.duration.set(null);
    expect(course.toUpdateRequest().duration).toBe(0);
  });
});

describe("saving", () => {
  it.each([
    [EditableJig.fromId(ID), "jig", "Jig"],
    [EditablePlaylist.fromId(ID), "playlist", "Playlist"],
    [EditableResource.fromId(ID), "resource", "Resource"],
    [EditableCourse.fromId(ID), "course", "Course"],
  ] as const)("%o uses its own endpoints", async (asset, kind, name) => {
    vi.mocked(api.withAuth).mockClear();
    await asset.saveDraft();
    await asset.saveAdminData();
    await asset.publish();
    const params = { [`${kind}_id`]: ID };
    expect(vi.mocked(api.withAuth).mock.calls).toEqual([
      [`${kind}.UpdateDraftData`, params, asset.toUpdateRequest()],
      [`${kind}.${name}AdminDataUpdate`, params, asset.toUpdateAdminDataRequest()],
      [`${kind}.Publish`, params],
    ]);
  });
});

describe("EditableAsset", () => {
  it("conversions keep the type and the id", () => {
    const assets = [EditableJig.fromResponse(JIG), EditablePlaylist.fromResponse(PLAYLIST), EditableResource.fromResponse(RESOURCE), EditableCourse.fromResponse(COURSE)];
    expect(assets.map(({ kind }) => kind)).toEqual(["jig", "playlist", "resource", "course"]);
    const ids = assets.map(editableAssetId);
    expect(ids).toEqual([{ jigId: ID }, { playlistId: ID }, { resourceId: ID }, { courseId: ID }]);
    expect(ids.map(editableAssetFromId).map(({ kind }) => kind)).toEqual(["jig", "playlist", "resource", "course"]);
  });

  it("fillFromAsset fills the same type and crashes on another", () => {
    const jig = editableAssetFromId({ jigId: ID });
    fillFromAsset(jig, { jig: JIG });
    expect(jig.displayName.get()).toBe("Name");
    expect(() => fillFromAsset(jig, { course: COURSE })).toThrow("assertion `left == right` failed\n  left: Jig\n right: Course");
    expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
  });

  it("a course has no age ranges or affiliations: asking crashes", () => {
    const course = EditableCourse.fromId(ID);
    expect(() => editableAssetAgeRanges(course)).toThrow(new PanicError("not implemented: unsupported age_range kind!"));
    expect(() => editableAssetAffiliations(course)).toThrow(new PanicError("not implemented: unsupported affiliation kind!"));
    const jig = EditableJig.fromResponse(JIG);
    expect(editableAssetAgeRanges(jig)).toBe(jig.ageRanges);
    expect(editableAssetAffiliations(jig)).toBe(jig.affiliations);
    expect(asJig(jig)).toBe(jig);
    expect(() => asJig(course)).toThrow("internal error: entered unreachable code");
  });
});
