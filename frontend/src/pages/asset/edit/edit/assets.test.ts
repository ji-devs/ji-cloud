// The editors of playlists, courses and resources: loading, routes and URLs, the name, and what the sidebar's frame does.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssetEditRoute, AssetId } from "../../../../contract/index";
import { resetPortingDefects } from "../../../../lib/crash";
import { loadData, navigateToPublish, onAssetEditorMessage } from "./actions";
import { isLandingRoute, isPublishRoute, updateDisplayName } from "./sidebar/actions";
import { onJigEditorMessage } from "./sidebar/jig/actions";
import { createSidebar } from "./sidebar/state";
import { courseResponse, editorOf, JIG, module, playlistJig, playlistResponse, resourceResponse, settle, stubServer, unit, uuid, type Server } from "./testing";

let server: Server;
beforeEach(() => {
  server = stubServer();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(async () => {
  await settle();
  resetPortingDefects();
});

const PLAYLIST = { id: { playlistId: JIG }, route: { Playlist: [JIG, "Landing"] } } satisfies { id: AssetId; route: AssetEditRoute };
const COURSE = { id: { courseId: JIG }, route: { Course: [JIG, "Landing"] } } satisfies { id: AssetId; route: AssetEditRoute };
const RESOURCE = { id: { resourceId: JIG }, route: { Resource: [JIG, "Landing"] } } satisfies { id: AssetId; route: AssetEditRoute };
const DRAFT = { playlist: `GET /v1/playlist/${JIG}/draft`, course: `GET /v1/course/${JIG}/draft`, resource: `GET /v1/resource/${JIG}/draft` };

describe("loading", () => {
  it("a playlist asks for its JIGs, and shows them in order between the cover and an empty spot", async () => {
    server.on(DRAFT.playlist, { body: playlistResponse([uuid(11), uuid(12)]) });
    const release = server.hold(`GET /v1/jig/${uuid(11)}/live`, { body: playlistJig(11) });
    server.on(`GET /v1/jig/${uuid(12)}/live`, { body: playlistJig(12) });
    const editor = editorOf(PLAYLIST.id, PLAYLIST.route, []);
    const loading = loadData(editor);
    await settle();
    expect(server.sent).toEqual([DRAFT.playlist, `GET /v1/jig/${uuid(11)}/live`, `GET /v1/jig/${uuid(12)}/live`]);
    expect(editor.spots.get()).toEqual([]);
    release();
    await loading;
    expect(editor.spots.get().map(({ item }) => item)).toEqual([{ cover: module(1, "ResourceCover") }, { jig: playlistJig(11) }, { jig: playlistJig(12) }, null]);
    expect(editor.asset.displayName.get()).toBe("Aleph Bet");
  });

  it("leaves out a JIG that is gone, but shows no list that lost one to another failure", async () => {
    server.on(DRAFT.playlist, { body: playlistResponse([uuid(11)]) });
    server.on(`GET /v1/jig/${uuid(11)}/live`, { status: 404 });
    const editor = editorOf(PLAYLIST.id, PLAYLIST.route, []);
    await loadData(editor);
    expect(editor.spots.get().map(({ item }) => item)).toEqual([{ cover: module(1, "ResourceCover") }, null]);
    server.on(`GET /v1/jig/${uuid(11)}/live`, { status: 500 });
    await expect(loadData(editorOf(PLAYLIST.id, PLAYLIST.route, []))).rejects.toThrow();
  });

  it("a course shows its cover and its units, without an empty spot", async () => {
    server.on(DRAFT.course, { body: courseResponse([unit(21), unit(22)]) });
    const editor = editorOf(COURSE.id, COURSE.route, []);
    await loadData(editor);
    expect(editor.spots.get().map(({ item }) => item)).toEqual([{ cover: module(1, "ResourceCover") }, { unit: unit(21) }, { unit: unit(22) }]);
    expect(editor.course.units.get()).toHaveLength(2);
  });

  it("an older asset without a cover gets one, and is asked for again", async () => {
    const resource = resourceResponse();
    server.on(DRAFT.resource, { body: { ...resource, resourceData: { ...resource.resourceData, cover: null } } });
    server.on("POST /v1/module/draft", { body: { id: uuid(9) } });
    await loadData(editorOf(RESOURCE.id, RESOURCE.route, []));
    expect(server.sent).toEqual([DRAFT.resource, "POST /v1/module/draft", DRAFT.resource]);
    expect(server.bodies).toContainEqual(expect.objectContaining({ resourceId: JIG }));
  });

  it("a resource has no spots", async () => {
    server.on(DRAFT.resource, { body: resourceResponse() });
    const editor = editorOf(RESOURCE.id, RESOURCE.route, []);
    await loadData(editor);
    expect(editor.spots.get()).toEqual([]);
    expect(editor.asset.displayName.get()).toBe("Aleph Bet");
  });
});

describe("routes", () => {
  it.each([
    [PLAYLIST, { Playlist: [JIG, "Publish"] }, `/asset/edit/playlist/${JIG}/publish`],
    [COURSE, { Course: [JIG, "Publish"] }, `/asset/edit/course/${JIG}/publish`],
    [RESOURCE, { Resource: [JIG, "Landing"] }, `/asset/edit/resource/${JIG}`],
  ] as const)("the publish page of %o", (asset, route, path) => {
    const editor = editorOf(asset.id, asset.route, []);
    navigateToPublish(editor);
    expect(editor.route.get()).toEqual(route);
    expect(window.location.pathname).toBe(path);
  });

  it("only a JIG has a question bank", () => {
    const editor = editorOf(PLAYLIST.id, PLAYLIST.route, []);
    onAssetEditorMessage(editor, "OpenQuestionBank");
    expect(editor.route.get()).toEqual(PLAYLIST.route);
  });

  it("the sidebar is open beside the picker and the unit editor only", () => {
    const open: AssetEditRoute[] = [PLAYLIST.route, COURSE.route, { Course: [JIG, { Unit: null }] }, { Course: [JIG, { Unit: uuid(2) }] }];
    const collapsed: AssetEditRoute[] = [RESOURCE.route, { Playlist: [JIG, "Publish"] }, { Playlist: [JIG, { Cover: uuid(1) }] }, { Course: [JIG, "Publish"] }, { Course: [JIG, { Cover: uuid(1) }] }];
    expect(open.map(isLandingRoute)).toEqual([true, true, true, true]);
    expect(isLandingRoute({ Jig: [JIG, "AiCreator"] })).toBe(true);
    expect(collapsed.map(isLandingRoute)).toEqual([false, false, false, false, false]);
    expect(collapsed.map(isPublishRoute)).toEqual([false, true, false, true, false]);
  });
});

describe("the name", () => {
  it.each([
    [PLAYLIST, `PATCH /v1/playlist/${JIG}`],
    [COURSE, `PATCH /v1/course/${JIG}`],
  ] as const)("of %o is saved with each input", async (asset, request) => {
    server.on(request, { status: 204 });
    const editor = editorOf(asset.id, asset.route, []);
    updateDisplayName(createSidebar(editor), "New");
    await settle();
    expect(server.sent).toEqual([request]);
    expect(server.bodies).toEqual([{ displayName: "New" }]);
    expect(editor.asset.displayName.get()).toBe("New");
  });
});

it("Next of a module frame goes to the first page, also in the editor of a playlist", () => {
  const sidebar = createSidebar(editorOf(PLAYLIST.id, { Playlist: [JIG, { Cover: uuid(1) }] }, []));
  onJigEditorMessage(sidebar, "Next");
  expect(sidebar.editor.route.get()).toEqual({ Playlist: [JIG, "Landing"] });
});
