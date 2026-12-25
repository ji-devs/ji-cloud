// The rows of a playlist's and a course's sidebar: clicks, dropping a JIG, moving, deleting, duplicating, what they show.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssetEditRoute } from "../../../../../../contract/index";
import { PanicError, resetPortingDefects } from "../../../../../../lib/crash";
import type { SpotItem } from "../../state";
import { crashingDeps, editorOf, JIG, module, playlistJig, settle, stubServer, unit, uuid, type Server } from "../../testing";
import { duplicateUnit } from "../course/actions";
import { createSidebar, type Sidebar } from "../state";
import { addEmptyModuleAfter, assignToEmptySpot, deleteSpot, moveIndex, onSpotClick } from "./actions";
import { jigToDropData, spotFromAssetJson } from "./playlist-actions";
import { createSpotState, isSelected, unitName, windowState, type SpotState } from "./state";

let server: Server;
beforeEach(() => {
  server = stubServer();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(async () => {
  await settle();
  resetPortingDefects();
});

const COVER: SpotItem = { cover: module(1, "ResourceCover") };
const J1: SpotItem = { jig: playlistJig(11) };
const J2: SpotItem = { jig: playlistJig(12) };
const U1: SpotItem = { unit: unit(21) };
const U2: SpotItem = { unit: unit(22, { video: { url: "https://youtu.be/dQw4w9WgXcQ", start_at: null, end_at: null, captions: false, muted: false, autoplay: false, done_action: null } }) };
const PATCH_PLAYLIST = `PATCH /v1/playlist/${JIG}`;
const unitPath = (n: number): string => `/v1/course/${JIG}/unit/${uuid(n)}`;

const playlist = (...items: (SpotItem | null)[]): Sidebar => createSidebar(editorOf({ playlistId: JIG }, { Playlist: [JIG, "Landing"] }, items));
const course = (...items: (SpotItem | null)[]): Sidebar => createSidebar(editorOf({ courseId: JIG }, { Course: [JIG, "Landing"] }, items));

function rowAt(sidebar: Sidebar, index: number): SpotState {
  const spots = sidebar.editor.spots.get();
  const spot = spots[index];
  if (spot === undefined) throw new Error(`no spot ${index}`);
  return createSpotState(sidebar, spots, index, spot);
}
const items = (sidebar: Sidebar): (SpotItem | null)[] => sidebar.editor.spots.get().map(({ item }) => item);
const route = (sidebar: Sidebar): AssetEditRoute => sidebar.editor.route.get();

describe("a playlist", () => {
  it("a JIG dropped on the empty spot takes it, gets a new empty spot after it, and the whole list is saved", async () => {
    server.on(PATCH_PLAYLIST, { status: 204 });
    const sidebar = playlist(COVER, J1, null);
    assignToEmptySpot(rowAt(sidebar, 2), jigToDropData(playlistJig(12)));
    await settle();
    expect(items(sidebar)).toEqual([COVER, J1, J2, null]);
    expect(server.sent).toEqual([PATCH_PLAYLIST]);
    expect(server.bodies).toEqual([{ items: [uuid(11), uuid(12)] }]);
  });

  it("a filled spot takes no drop, and neither does an empty one take what is no asset", async () => {
    const sidebar = playlist(COVER, J1, null);
    assignToEmptySpot(rowAt(sidebar, 1), jigToDropData(playlistJig(12)));
    await settle();
    assignToEmptySpot(rowAt(sidebar, 2), "nothing");
    await settle();
    expect(items(sidebar)).toEqual([COVER, J1, null]);
    expect(server.sent).toEqual([]);
  });

  it("a dropped resource, course or playlist crashes the page (PB-T108-playlist-drop-other-asset)", () => {
    for (const kind of ["resource", "course", "playlist"]) expect(() => spotFromAssetJson(JSON.stringify({ [kind]: {} }))).toThrow(PanicError);
  });

  it("moving a JIG saves the new order; the ends do nothing (PB-Q-asset-edit-41)", async () => {
    server.on(PATCH_PLAYLIST, { status: 500 });
    const sidebar = playlist(COVER, J1, J2, null);
    moveIndex(rowAt(sidebar, 1), "Up");
    await settle();
    moveIndex(rowAt(sidebar, 2), "Down");
    await settle();
    expect(server.sent).toEqual([]);
    moveIndex(rowAt(sidebar, 1), "Down");
    await settle();
    expect(items(sidebar)).toEqual([COVER, J2, J1, null]);
    expect(server.bodies).toEqual([{ items: [uuid(12), uuid(11)] }]);
  });

  it("deleting a row saves the list, also when the row was empty", async () => {
    server.on(PATCH_PLAYLIST, { status: 204 });
    const sidebar = playlist(COVER, J1, null, J2, null);
    deleteSpot(rowAt(sidebar, 1));
    await settle();
    deleteSpot(rowAt(sidebar, 1));
    await settle();
    expect(items(sidebar)).toEqual([COVER, J2, null]);
    expect(server.bodies).toEqual([{ items: [uuid(12)] }, { items: [uuid(12)] }]);
  });

  it("a click opens the cover's editor or the picker, without a new URL (PB-Q-asset-edit-14)", () => {
    const sidebar = playlist(COVER, J1, null);
    onSpotClick(rowAt(sidebar, 0));
    expect(route(sidebar)).toEqual({ Playlist: [JIG, { Cover: uuid(1) }] });
    onSpotClick(rowAt(sidebar, 1));
    expect(route(sidebar)).toEqual({ Playlist: [JIG, "Landing"] });
    expect(window.location.pathname).toBe("/start");
  });

  it("the add button puts an empty spot after a row and keeps the page", () => {
    const sidebar = playlist(COVER, J1, J2, null);
    const before = route(sidebar);
    addEmptyModuleAfter(rowAt(sidebar, 1));
    expect(items(sidebar)).toEqual([COVER, J1, null, J2, null]);
    expect(route(sidebar)).toBe(before);
    expect(server.sent).toEqual([]);
  });

  it("no row is the selected one, and every filled row shows a picture", () => {
    const sidebar = playlist(COVER, J1, null);
    const page: AssetEditRoute = { Playlist: [JIG, { Cover: uuid(1) }] };
    const rows = [0, 1, 2].map((index) => rowAt(sidebar, index));
    expect(rows.map((row) => isSelected(row, page))).toEqual([false, false, false]);
    expect(rows.map((row) => windowState(row, page))).toEqual(["thumbnail", "thumbnail", "empty"]);
    expect(rows.map(unitName)).toEqual(["", "", ""]);
  });
});

describe("a course", () => {
  it("the add button opens the page of a new unit for that place", () => {
    const sidebar = course(COVER, U1, U2);
    addEmptyModuleAfter(rowAt(sidebar, 1));
    expect(items(sidebar)).toEqual([COVER, U1, null, U2]);
    expect(sidebar.editor.targetIndex.get()).toBe(1);
    expect(route(sidebar)).toEqual({ Course: [JIG, { Unit: null }] });
  });

  it("a click opens a unit with its URL, the cover and an empty row without", () => {
    const sidebar = course(COVER, U1, null);
    onSpotClick(rowAt(sidebar, 0));
    expect(route(sidebar)).toEqual({ Course: [JIG, { Cover: uuid(1) }] });
    onSpotClick(rowAt(sidebar, 2));
    expect(route(sidebar)).toEqual({ Course: [JIG, { Unit: null }] });
    expect(window.location.pathname).toBe("/start");
    onSpotClick(rowAt(sidebar, 1));
    expect(route(sidebar)).toEqual({ Course: [JIG, { Unit: uuid(21) }] });
    expect(window.location.pathname).toBe(`/asset/edit/course/${JIG}/unit/${uuid(21)}`);
  });

  it("moving a unit saves its place among the units", async () => {
    server.on(`PATCH ${unitPath(21)}`, { status: 204 });
    const sidebar = course(COVER, U1, U2);
    moveIndex(rowAt(sidebar, 1), "Down");
    await settle();
    expect(items(sidebar)).toEqual([COVER, U2, U1]);
    expect(server.sent).toEqual([`PATCH ${unitPath(21)}`]);
    expect(server.bodies).toEqual([{ index: 1 }]);
  });

  it("deleting a unit removes its row first; a failure crashes the page", async () => {
    server.on(`DELETE ${unitPath(21)}/draft`, { status: 204 });
    const sidebar = course(COVER, U1, U2);
    deleteSpot(rowAt(sidebar, 1));
    await settle();
    expect(items(sidebar)).toEqual([COVER, U2]);
    expect(server.sent).toEqual([`DELETE ${unitPath(21)}/draft`]);
    const { deps, lastTask } = crashingDeps();
    const failing = createSidebar(editorOf({ courseId: JIG }, { Course: [JIG, "Landing"] }, [COVER, U2], deps));
    deleteSpot(rowAt(failing, 1));
    await expect(lastTask()).rejects.toThrow();
    expect(items(failing)).toEqual([COVER]);
  });

  it("duplicating a unit adds the copy after all others and opens it, without a new URL", async () => {
    server.on(`POST /v1/course/${JIG}/unit`, { status: 201, body: { id: uuid(23) } });
    const sidebar = course(COVER, U1, U2);
    duplicateUnit(sidebar, unit(21));
    await settle();
    expect(server.bodies).toEqual([{ displayName: "Unit 21", description: "About 21", link: "https://example.org/21" }]);
    expect(items(sidebar)).toEqual([COVER, U1, U2, { unit: { ...unit(21), id: uuid(23) } }]);
    expect(route(sidebar)).toEqual({ Course: [JIG, { Unit: uuid(23) }] });
    expect(window.location.pathname).toBe("/start");
  });

  it("the open unit is the selected row, and a new unit's page selects the cover (PB-Q-asset-edit-42)", () => {
    const sidebar = course(COVER, U1, null);
    const rows = [0, 1, 2].map((index) => rowAt(sidebar, index));
    expect(rows.map((row) => isSelected(row, { Course: [JIG, { Unit: uuid(21) }] }))).toEqual([false, true, false]);
    expect(rows.map((row) => isSelected(row, { Course: [JIG, { Unit: null }] }))).toEqual([true, false, false]);
    expect(rows.map((row) => windowState(row, { Course: [JIG, "Landing"] }))).toEqual(["thumbnail", "unit", "unit"]);
    expect(rows.map(unitName)).toEqual(["Cover", "Unit 21", ""]);
  });
});
