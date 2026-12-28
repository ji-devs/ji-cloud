// The sidebar: publishing or pointing out what is missing, the requests for the name, and the modules that are
// copied, pasted, converted or reported by a module editor. Bodies and order of the requests as the server gets them.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { shoreshWheelBodyExt } from "../../../../../lib/module-body/shoresh-wheel";
import { jigEditRoute, routeModuleId } from "../state";
import { crashingDeps, editorWith, JIG, MEMORY_BODY, module, moduleDraft, settle, spotIds, stubServer, uuid, type Server } from "../testing";
import { highlightProblems, isLandingRoute, onPublishClick, setHighlight, updateDisplayName } from "./actions";
import { duplicateModule, getPlayerOptions, onJigEditorMessage, useModuleAs } from "./jig/actions";
import { copyModule, pasteModule } from "./jig/copy-paste-module";
import { canPublish, createSidebar } from "./state";

let server: Server;
beforeEach(() => {
  server = stubServer();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(async () => {
  await settle();
  localStorage.clear();
});

const COVER = module(1, "Cover");
const MEMORY = module(2, "Memory");
const POSTER = module(3, "Poster", false);
const CREATED = module(9, "Memory");
const CREATE = "POST /v1/module/draft";

describe("publishing", () => {
  it("needs a module, and no incomplete one; the cover alone is no content", () => {
    expect(canPublish(createSidebar(editorWith([null, null])))).toBe(false);
    expect(canPublish(createSidebar(editorWith([COVER, null])))).toBe(false);
    expect(canPublish(createSidebar(editorWith([COVER, MEMORY, null])))).toBe(true);
    expect(canPublish(createSidebar(editorWith([COVER, POSTER, null])))).toBe(false);
  });

  it("goes to the page with the sidebar collapsed", () => {
    const editor = editorWith([COVER, MEMORY, null]);
    const sidebar = createSidebar(editor);
    onPublishClick(sidebar);
    expect(sidebar.collapsed.get()).toBe(true);
    expect(jigEditRoute(editor.route.get())).toBe("Publish");
    expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}/publish`);
  });

  it("points out the first incomplete module, or the publish window of an empty JIG, and opens the sidebar", () => {
    const editor = editorWith([COVER, MEMORY, POSTER, null]);
    const sidebar = createSidebar(editor);
    sidebar.collapsed.set(true);
    onPublishClick(sidebar);
    expect(sidebar.highlight.get()).toEqual({ kind: "Module", index: 2 });
    expect(sidebar.collapsed.get()).toBe(false);
    expect(isLandingRoute(editor.route.get())).toBe(true);
    editor.spots.set([]);
    highlightProblems(sidebar);
    expect(sidebar.highlight.get()).toEqual({ kind: "Publish" });
  });

  it("an equal highlight is not a new one", () => {
    const sidebar = createSidebar(editorWith([]));
    setHighlight(sidebar, { kind: "Module", index: 1 });
    const first = sidebar.highlight.get();
    setHighlight(sidebar, { kind: "Module", index: 1 });
    expect(sidebar.highlight.get()).toBe(first);
    setHighlight(sidebar, { kind: "Module", index: 2 });
    expect(sidebar.highlight.get()).not.toBe(first);
  });
});

it("the name is sent at once, and what is typed meanwhile when that save is over", async () => {
  const path = `PATCH /v1/jig/${JIG}`;
  const release = server.hold(path, { status: 204 });
  const editor = editorWith([]);
  const sidebar = createSidebar(editor);
  updateDisplayName(sidebar, "A");
  await settle();
  updateDisplayName(sidebar, "Al");
  updateDisplayName(sidebar, "Ale");
  await settle();
  expect(server.bodies).toEqual([{ displayName: "A" }]);
  release();
  await settle();
  expect(server.bodies).toEqual([{ displayName: "A" }, { displayName: "Ale" }]);
  expect(server.aborted).toEqual([]);
  expect(editor.jig.displayName.get()).toBe("Ale");
});

describe("copies", () => {
  it("duplicate: reads, creates, inserts before the last spot and opens it", async () => {
    server.on(`GET /v1/jig/module/draft/${MEMORY.id}`, { body: moduleDraft(2) });
    server.on(CREATE, { body: CREATED });
    const editor = editorWith([COVER, MEMORY, POSTER, null]);
    duplicateModule(createSidebar(editor), MEMORY.id);
    await settle();
    expect(server.sent).toEqual([`GET /v1/jig/module/draft/${MEMORY.id}`, CREATE]);
    expect(server.bodies[1]).toEqual({ jigId: JIG, body: MEMORY_BODY });
    expect(spotIds(editor)).toEqual([COVER.id, MEMORY.id, POSTER.id, CREATED.id, null]);
    expect(routeModuleId(editor.route.get())).toBe(CREATED.id);
    expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}/${CREATED.id}`);
  });

  it("a copy of a Custom Activity asks for the original's source, and does without", async () => {
    const draft = moduleDraft(2);
    server.on(`GET /v1/jig/module/draft/${MEMORY.id}`, { body: { ...draft, module: { ...draft.module, body: { htmlPackage: { content: null } } } } });
    server.on(CREATE, { body: CREATED });
    const copy = `POST /v1/jig/${JIG}/module/${CREATED.id}/source/copy`;
    server.on(copy, { status: 404 });
    const editor = editorWith([COVER, MEMORY, null]);
    duplicateModule(createSidebar(editor), MEMORY.id);
    await settle();
    expect(server.sent).toEqual([`GET /v1/jig/module/draft/${MEMORY.id}`, CREATE, copy]);
    expect(server.bodies.at(-1)).toEqual({ fromModuleId: MEMORY.id });
    expect(spotIds(editor)).toEqual([COVER.id, MEMORY.id, CREATED.id, null]);
  });

  it("a hidden activity is not copied, and the person hears so", async () => {
    server.on(`GET /v1/jig/module/draft/${MEMORY.id}`, { body: moduleDraft(2) });
    server.on(CREATE, { status: 409, body: {} });
    const editor = editorWith([COVER, MEMORY, null]);
    duplicateModule(createSidebar(editor), MEMORY.id);
    await settle();
    expect(spotIds(editor)).toEqual([COVER.id, MEMORY.id, null]);
    expect(document.body.textContent).toContain("This activity isn't available right now.");
  });

  it("paste: after the last module, and opens it", async () => {
    server.on("GET /v1/jig/module/draft/", { body: moduleDraft(2) });
    server.on(CREATE, { body: CREATED });
    const editor = editorWith([COVER, POSTER, null]);
    const sidebar = createSidebar(editor);
    pasteModule(sidebar);
    await settle();
    expect(server.sent).toEqual([]);
    copyModule(sidebar, MEMORY.id);
    expect(localStorage.getItem("COPY_MODULE")).toBe(`${JIG},${MEMORY.id}`);
    pasteModule(sidebar);
    await settle();
    expect(server.sent).toEqual([`GET /v1/jig/module/draft/${MEMORY.id}`, CREATE]);
    expect(spotIds(editor)).toEqual([COVER.id, POSTER.id, CREATED.id, null]);
    expect(routeModuleId(editor.route.get())).toBe(CREATED.id);
  });

  it("a stored copy of another shape crashes (PB-T032-002)", () => {
    const sidebar = createSidebar(editorWith([COVER, null]));
    for (const stored of ["", "one", `${JIG},no-uuid`]) {
      localStorage.setItem("COPY_MODULE", stored);
      expect(() => pasteModule(sidebar)).toThrow();
    }
  });

  it("use as: converts the content, keeps whether it was complete, and only logs a failure", async () => {
    server.on(`GET /v1/jig/module/draft/${MEMORY.id}`, { body: moduleDraft(2, false) });
    server.on(CREATE, { body: { ...CREATED, kind: "Memory", is_complete: true } });
    const editor = editorWith([COVER, MEMORY, null]);
    const sidebar = createSidebar(editor);
    useModuleAs(sidebar, "Matching", MEMORY.id);
    await settle();
    expect(server.bodies[1]).toMatchObject({ jigId: JIG, body: { matching: { content: { base: {} } } } });
    expect(editor.spots.get()[2]?.module).toEqual({ ...CREATED, kind: "Matching", is_complete: false });
    server.on(CREATE, { status: 500 });
    useModuleAs(sidebar, "Matching", MEMORY.id);
    await settle();
    expect(editor.spots.get()).toHaveLength(4);
    expect(console.error).toHaveBeenLastCalledWith("request to create module failed!");
    expect(sidebar.loader.isLoading()).toBe(false);
  });

  it("a duplicate that cannot be read crashes the page", async () => {
    const { deps, lastTask } = crashingDeps();
    duplicateModule(createSidebar(editorWith([COVER, null], "Landing", deps)), MEMORY.id);
    await expect(lastTask()).rejects.toThrow();
    expect(server.sent).toHaveLength(1);
  });
});

describe("messages of the module editors", () => {
  it("Complete changes the module's mark only, without a request", async () => {
    const editor = editorWith([COVER, MEMORY, null]);
    const sidebar = createSidebar(editor);
    onJigEditorMessage(sidebar, { Complete: [MEMORY.id, false] });
    expect(editor.spots.get().map((spot) => spot.isIncomplete.get())).toEqual([false, true, false]);
    onJigEditorMessage(sidebar, { Complete: [MEMORY.id, true] });
    onJigEditorMessage(sidebar, { Complete: [uuid(77), false] });
    expect(editor.spots.get().some((spot) => spot.isIncomplete.get())).toBe(false);
    await settle();
    expect(server.sent).toEqual([]);
  });

  it("Complete of a wheel reads its game again, and keeps the name when that fails", async () => {
    const wheel = module(5, "ShoreshWheel");
    const editor = editorWith([COVER, wheel, null]);
    const key = `GET /v1/jig/module/draft/${wheel.id}`;
    const body = { shoreshWheel: shoreshWheelBodyExt.newWithModeAndTheme("MakeTheVerb", "Blank") };
    server.on(key, { body: { module: { ...moduleDraft(5).module, body } } });
    onJigEditorMessage(createSidebar(editor), { Complete: [wheel.id, true] });
    await settle();
    expect(editor.spots.get().map(({ game }) => game.get())).toEqual([undefined, "Make the verb", undefined]);
    server.on(key, { status: 500, body: {} });
    onJigEditorMessage(createSidebar(editor), { Complete: [wheel.id, true] });
    await settle();
    expect(editor.spots.get()[1]?.game.get()).toBe("Make the verb");
  });

  it("AppendModule opens the module; Next goes back to the picker with its URL", () => {
    const editor = editorWith([COVER, null], { Module: COVER.id });
    const sidebar = createSidebar(editor);
    onJigEditorMessage(sidebar, { AppendModule: CREATED });
    expect(spotIds(editor)).toEqual([COVER.id, CREATED.id, null]);
    expect(routeModuleId(editor.route.get())).toBe(CREATED.id);
    expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}/${CREATED.id}`);
    onJigEditorMessage(sidebar, "Next");
    expect(isLandingRoute(editor.route.get())).toBe(true);
    expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}`);
  });
});

it("the preview plays the draft with the settings on the page", () => {
  const editor = editorWith([]);
  editor.jig.direction.set("rtl");
  editor.jig.dragAssist.set(true);
  const options = getPlayerOptions(editor.jig);
  expect(options).toMatchObject({ draft_or_live: "Draft", direction: "RightToLeft", drag_assist: true, play_token: null, is_student: false, quota: false });
});
