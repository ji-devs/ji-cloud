// The rows of the sidebar: filling a spot from the picker, moving, deleting, which rows are built again, and what a
// row's menu offers.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LiteModule, ModuleKind } from "../../../../../../contract/index";
import { isLandingRoute } from "../actions";
import { notice } from "../../../../../../ui/toasts/toasts";
import { duplicateAsKinds, menuLines } from "../jig/menu/menu-items";
import { createSidebar, type Sidebar } from "../state";
import { crashingDeps, editorWith, JIG, module, questionBank, settle, spotIds, stubServer, uuid, type Server } from "../../testing";
import { createSpot, routeModuleId, type SidebarSpot } from "../../state";
import { addEmptyModuleAfter, assignToEmptySpot, deleteSpot, dropOnPanel, moveIndex, moveTo, onSpotClick } from "./actions";
import { createSpotState, movableIndex, rebuildRows, windowState, type SpotState } from "./state";

vi.mock("../../../../../../ui/toasts/toasts", () => ({ notice: vi.fn(), toastOnErr: vi.fn((answer: unknown) => answer) }));
const page = vi.hoisted((): { hidden: ModuleKind[] } => ({ hidden: [] }));
vi.mock("../../../../../../lib/visibility", () => ({ isModuleVisible: (kind: ModuleKind) => !page.hidden.includes(kind) }));

let server: Server;
beforeEach(() => {
  server = stubServer();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(settle);

const COVER = module(1, "Cover");
const A = module(2, "Memory");
const B = module(3, "Poster");
const C = module(4, "Video");
const CREATED = module(9, "Flashcards", false);
const CREATE = "POST /v1/module/draft";
const patch = ({ id }: LiteModule): string => `PATCH /v1/module/draft/${id}`;

function rowAt(sidebar: Sidebar, index: number): SpotState {
  const spots = sidebar.editor.spots.get();
  const spot = spots[index];
  if (spot === undefined) throw new Error(`no spot ${index}`);
  return createSpotState(sidebar, spots, index, spot);
}

const sidebarOf = (...modules: (LiteModule | null)[]): Sidebar => createSidebar(editorWith(modules));

describe("a drop from the picker", () => {
  it("creates the module, sets its place, then opens it; the list changes last and gets a new empty spot", async () => {
    server.on(CREATE, { body: CREATED });
    const release = server.hold(patch(CREATED), { status: 204 });
    const sidebar = sidebarOf(COVER, A, null);
    const { editor } = sidebar;
    sidebar.highlight.set({ kind: "Module", index: 1 });
    assignToEmptySpot(rowAt(sidebar, 2), "flashcards");
    await settle();
    expect(server.sent).toEqual([CREATE, patch(CREATED)]);
    expect(server.bodies).toEqual([
      { jigId: JIG, body: { flashcards: { content: null } } },
      { jigId: JIG, body: null, index: 2, isComplete: null },
    ]);
    expect(sidebar.highlight.get()).toBeNull();
    // Nothing shows until the second answer.
    expect(isLandingRoute(editor.route.get())).toBe(true);
    expect(spotIds(editor)).toEqual([COVER.id, A.id, null]);
    release();
    await settle();
    expect(sidebar.collapsed.get()).toBe(true);
    expect(routeModuleId(editor.route.get())).toBe(CREATED.id);
    expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}/${CREATED.id}`);
    expect(spotIds(editor)).toEqual([COVER.id, A.id, CREATED.id, null]);
    expect(editor.spots.get()[2]?.isIncomplete.get()).toBe(true);
  });

  it("two quick drops on one spot fill it once, and a deleted row above moves the place", async () => {
    server.on(CREATE, { body: CREATED });
    server.on("PATCH", { status: 204 });
    server.on("DELETE", { status: 204 });
    const sidebar = sidebarOf(COVER, A, null);
    const empty = rowAt(sidebar, 2);
    deleteSpot(rowAt(sidebar, 1));
    assignToEmptySpot(empty, "flashcards");
    assignToEmptySpot(empty, "memory");
    await settle();
    expect(server.sent).toEqual([`DELETE /v1/module/draft/${A.id}`, CREATE, patch(CREATED)]);
    expect(server.bodies.at(-1)).toMatchObject({ index: 1 });
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, CREATED.id, null]);
  });

  it("a spot between modules is filled without another empty one", async () => {
    server.on(CREATE, { body: CREATED });
    server.on(patch(CREATED), { status: 204 });
    const sidebar = sidebarOf(COVER, null, A, null);
    assignToEmptySpot(rowAt(sidebar, 1), "flashcards");
    await settle();
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, CREATED.id, A.id, null]);
  });

  it("refused since an admin has hidden the activity: the spot stays empty, and the person hears so", async () => {
    server.on(CREATE, { status: 409, body: {} });
    const sidebar = sidebarOf(COVER, null);
    assignToEmptySpot(rowAt(sidebar, 1), "flashcards");
    await settle();
    expect(vi.mocked(notice)).toHaveBeenLastCalledWith("This activity isn't available right now.");
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, null]);
    vi.mocked(notice).mockClear();
  });

  it("refused while the AI Creator builds the JIG in another tab: the build shows here too", async () => {
    server.on(CREATE, { status: 403, body: {} });
    server.on(`GET /v1/jig/${JIG}/question-bank/draft`, { body: { ...questionBank([]), unfinished_job: uuid(700) } });
    const sidebar = sidebarOf(COVER, null);
    assignToEmptySpot(rowAt(sidebar, 1), "flashcards");
    await settle();
    expect(vi.mocked(notice).mock.calls).toEqual([["The AI Creator is still building this JIG. You can add activities when it's done."]]);
    expect(sidebar.editor.aiUnfinished.get()).toBe(true);
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, null]);
  });

  it("the cover's spot takes only a cover, a filled spot nothing, and an unknown string nothing", async () => {
    const sidebar = sidebarOf(null, A, null);
    sidebar.highlight.set({ kind: "Publish" });
    assignToEmptySpot(rowAt(sidebar, 0), "memory");
    await settle();
    expect(vi.mocked(notice).mock.calls).toEqual([["The first spot is for the cover. Drop the activity below it."]]);
    assignToEmptySpot(rowAt(sidebar, 1), "memory");
    await settle();
    assignToEmptySpot(rowAt(sidebar, 2), "{}");
    await settle();
    expect(server.sent).toEqual([]);
    expect(sidebar.highlight.get()).toEqual({ kind: "Publish" });
    server.on(CREATE, { body: module(9, "Cover") });
    server.on("PATCH", { status: 204 });
    assignToEmptySpot(rowAt(sidebar, 0), "cover");
    await settle();
    expect(server.bodies.at(-1)).toMatchObject({ index: 0 });
    expect(spotIds(sidebar.editor)).toEqual([uuid(9), A.id, null]);
  });

  it("a drop beside the windows fills the first empty spot that takes it", async () => {
    server.on(CREATE, { body: CREATED });
    server.on("PATCH", { status: 204 });
    const sidebar = sidebarOf(null, A, null);
    dropOnPanel(sidebar, "flashcards");
    await settle();
    expect(spotIds(sidebar.editor)).toEqual([null, A.id, CREATED.id, null]);
    dropOnPanel(sidebar, "cover");
    await settle();
    expect(server.bodies.at(-1)).toMatchObject({ index: 0 });
  });

  it("a refused creation, or a refused place, crashes the page and leaves the list", async () => {
    const { deps, lastTask } = crashingDeps();
    const sidebar = createSidebar(editorWith([COVER, null], "Landing", deps));
    assignToEmptySpot(rowAt(sidebar, 1), "memory");
    await expect(lastTask()).rejects.toThrow();
    expect(server.sent).toEqual([CREATE]);
    server.on(CREATE, { body: CREATED });
    assignToEmptySpot(rowAt(sidebar, 1), "memory");
    await expect(lastTask()).rejects.toThrow();
    expect(server.sent.slice(1)).toEqual([CREATE, patch(CREATED)]);
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, null]);
  });
});

describe("moving", () => {
  it("changes the list first, then sends the new place; the answer does not matter", async () => {
    const release = server.hold(patch(B), { status: 500 });
    const sidebar = sidebarOf(COVER, A, B, C, null);
    moveTo(rowAt(sidebar, 2), 1);
    await settle();
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, B.id, A.id, C.id, null]);
    expect(server.bodies).toEqual([{ jigId: JIG, body: null, index: 1, isComplete: null }]);
    release();
    await settle();
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, B.id, A.id, C.id, null]);
    expect(sidebar.loader.isLoading()).toBe(false);
  });

  it("never moves the cover, over the cover, to or past the empty spot at the end, or nowhere", async () => {
    const sidebar = sidebarOf(COVER, A, B, null);
    for (const [from, to] of [[0, 1], [1, 0], [1, 3], [2, 9], [3, 1], [1, 1]] as const) {
      moveTo(rowAt(sidebar, from), to);
      await settle();
    }
    moveIndex(rowAt(sidebar, 0), "Up");
    moveIndex(rowAt(sidebar, 1), "Up");
    moveIndex(rowAt(sidebar, 2), "Down");
    await settle();
    expect(server.sent).toEqual([]);
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, A.id, B.id, null]);
  });

  it("an empty spot between modules moves without a request; without one at the end the last place is free", async () => {
    const sidebar = sidebarOf(COVER, null, A, null);
    moveIndex(rowAt(sidebar, 1), "Down");
    await settle();
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, A.id, null, null]);
    expect(server.sent).toEqual([]);
    server.on("PATCH", { status: 204 });
    const full = sidebarOf(COVER, A, B);
    moveIndex(rowAt(full, 1), "Down");
    await settle();
    expect(spotIds(full.editor)).toEqual([COVER.id, B.id, A.id]);
  });

  it("goes by where the row's module is now, not by where the row was built", async () => {
    server.on("PATCH", { status: 204 });
    const sidebar = sidebarOf(COVER, A, B, C, null);
    const row = rowAt(sidebar, 1);
    moveIndex(row, "Down");
    await settle();
    moveIndex(row, "Down");
    await settle();
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, B.id, C.id, A.id, null]);
    expect(server.bodies).toMatchObject([{ index: 2 }, { index: 3 }]);
  });
});

describe("deleting", () => {
  it("takes the row away after the request; the first page takes the place of an open one", async () => {
    const release = server.hold("DELETE", { status: 204 });
    const sidebar = createSidebar(editorWith([COVER, A, null], { Module: A.id }));
    deleteSpot(rowAt(sidebar, 1));
    await settle();
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, A.id, null]);
    expect(server.sent).toEqual([`DELETE /v1/module/draft/${A.id}`]);
    expect(server.bodies).toEqual([{ jigId: JIG }]);
    release();
    await settle();
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, null]);
    expect(isLandingRoute(sidebar.editor.route.get())).toBe(true);
  });

  it("an empty spot has no request; a refused one leaves the row", async () => {
    const sidebar = sidebarOf(COVER, null, A, null);
    deleteSpot(rowAt(sidebar, 1));
    await settle();
    expect(server.sent).toEqual([]);
    deleteSpot(rowAt(sidebar, 1));
    await settle();
    expect(server.sent).toHaveLength(1);
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, A.id, null]);
  });
});

it("an action waits for the one before", async () => {
  const release = server.hold(patch(A), { status: 204 });
  server.on("DELETE", { status: 204 });
  const sidebar = sidebarOf(COVER, A, B, null);
  moveTo(rowAt(sidebar, 1), 2);
  await settle();
  deleteSpot(rowAt(sidebar, 1));
  await settle();
  expect(server.sent).toEqual([patch(A)]);
  release();
  await settle();
  expect(server.sent).toEqual([patch(A), `DELETE /v1/module/draft/${B.id}`]);
  expect(spotIds(sidebar.editor)).toEqual([COVER.id, A.id, null]);
});

describe("clicks", () => {
  it("a module opens with its URL; an empty spot shows the picker", () => {
    const sidebar = sidebarOf(COVER, null);
    onSpotClick(rowAt(sidebar, 0));
    expect(sidebar.collapsed.get()).toBe(true);
    expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}/${COVER.id}`);
    onSpotClick(rowAt(sidebar, 1));
    expect(isLandingRoute(sidebar.editor.route.get())).toBe(true);
    expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}`);
  });

  it("the add button puts an empty spot after the row and shows the picker", () => {
    const sidebar = sidebarOf(COVER, A, null);
    addEmptyModuleAfter(rowAt(sidebar, 0));
    expect(spotIds(sidebar.editor)).toEqual([COVER.id, null, A.id, null]);
    expect(isLandingRoute(sidebar.editor.route.get())).toBe(true);
  });
});

describe("the rows for a changed list", () => {
  const rowsAfter = (change: (spots: readonly SidebarSpot[]) => readonly SidebarSpot[]): boolean[] => {
    const sidebar = sidebarOf(COVER, A, B, C, null);
    const spots = sidebar.editor.spots.get();
    const before = rebuildRows(sidebar, undefined, spots);
    return rebuildRows(sidebar, before, change(spots)).map((row, at) => row === before[at]);
  };

  it("keeps the rows that stay, and builds the others again", () => {
    expect(rowsAfter((spots) => [...spots])).toEqual([true, true, true, true, true]);
    // Two changed places.
    expect(rowsAfter(([cover, a, b, ...rest]) => [cover, b, a, ...rest].filter((spot) => spot !== undefined))).toEqual([true, false, false, true, true]);
    // Another number of spots.
    expect(rowsAfter((spots) => spots.slice(0, 4))).toEqual([false, false, false, false]);
    // One replaced: a removal and an insertion.
    expect(rowsAfter((spots) => spots.map((spot, at) => (at === 2 ? createSpot(CREATED) : spot)))).toEqual([false, false, false, false, false]);
  });

  it("only a module before another module, or at the very end, has the add button", () => {
    const sidebar = sidebarOf(COVER, A, null, B);
    expect([0, 1, 2, 3].map((index) => rowAt(sidebar, index).showAdd)).toEqual([true, false, false, true]);
  });

  it("the handle moves modules only, and the empty spots between them", () => {
    const sidebar = sidebarOf(COVER, A, null, B, null);
    expect([0, 1, 2, 3, 4].map((index) => movableIndex(rowAt(sidebar, index)))).toEqual([undefined, 1, 2, 3, undefined]);
  });

  it("the window shows the open module's picture, the others' thumbnails and the empty place", () => {
    const sidebar = createSidebar(editorWith([COVER, A, null], { Module: A.id }));
    const route = sidebar.editor.route.get();
    expect([0, 1, 2].map((index) => windowState(rowAt(sidebar, index), route))).toEqual(["thumbnail", "active", "empty"]);
  });
});

describe("the menu", () => {
  it("has the lines of the row's place", () => {
    const sidebar = sidebarOf(COVER, A, B, C, null);
    const lines = [0, 1, 2, 3, 4].map((index) => menuLines(rowAt(sidebar, index)).join(" "));
    expect(lines).toEqual([
      "edit",
      "edit move-down duplicate delete",
      "edit move-up move-down duplicate delete",
      "edit move-up duplicate delete",
      "delete",
    ]);
  });

  it("offers the three other card kinds", () => {
    expect(duplicateAsKinds("Memory")).toEqual(["Flashcards", "Matching", "CardQuiz"]);
    expect(duplicateAsKinds("Poster")).toEqual([]);
  });

  it("copies nothing that is hidden", () => {
    const sidebar = sidebarOf(COVER, module(21, "Memory"));
    page.hidden = ["Memory", "Matching"];
    expect(menuLines(rowAt(sidebar, 1))).toEqual(["edit", "delete"]);
    expect(duplicateAsKinds("Flashcards")).toEqual(["CardQuiz"]);
    page.hidden = [];
  });
});
