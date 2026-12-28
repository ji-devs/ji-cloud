// The JIG editor page: loading, routes and URLs, the onboarding video, and the module frames' messages to the page.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetPortingDefects } from "../../../../lib/crash";
import { closeOnboardingForGood, goToRouteJig, loadData, onAssetEditorMessage, setRouteJig } from "./actions";
import { jigEditRoute, routeModuleId } from "./state";
import { editorWith, jigResponse, JIG, module, settle, spotIds, stubServer, uuid, type Server } from "./testing";

let server: Server;
beforeEach(() => {
  server = stubServer();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(async () => {
  await settle();
  localStorage.clear();
  resetPortingDefects();
});

const DRAFT = `GET /v1/jig/${JIG}/draft`;

describe("loading", () => {
  it("shows the modules and an empty spot after them", async () => {
    server.on(DRAFT, { body: jigResponse([module(1, "Cover"), module(2, "Memory", false)]) });
    const editor = editorWith([]);
    await loadData(editor);
    expect(server.sent).toEqual([DRAFT]);
    expect(spotIds(editor)).toEqual([uuid(1), uuid(2), null]);
    expect(editor.spots.get().map((spot) => spot.isIncomplete.get())).toEqual([false, true, false]);
    expect(editor.jig.displayName.get()).toBe("Aleph Bet");
  });

  it("puts an empty cover first when the first module is not one", async () => {
    server.on(DRAFT, { body: jigResponse([module(2, "Memory")]) });
    const editor = editorWith([]);
    await loadData(editor);
    expect(spotIds(editor)).toEqual([null, uuid(2), null]);
    server.on(DRAFT, { body: jigResponse([]) });
    const empty = editorWith([]);
    await loadData(empty);
    expect(spotIds(empty)).toEqual([null, null]);
  });

  it("a second load replaces the spots", async () => {
    server.on(DRAFT, { body: jigResponse([module(1, "Cover"), module(2, "Memory"), module(3, "Poster")]) });
    const editor = editorWith([]);
    await loadData(editor);
    server.on(DRAFT, { body: jigResponse([module(1, "Cover"), module(3, "Poster", false)]) });
    await loadData(editor);
    expect(spotIds(editor)).toEqual([uuid(1), uuid(3), null]);
    expect(editor.spots.get().map((spot) => spot.isIncomplete.get())).toEqual([false, true, false]);
  });

  it("a failed request crashes the page", async () => {
    const editor = editorWith([]);
    await expect(loadData(editor)).rejects.toThrow();
    expect(document.body.innerHTML).toContain("panic-message");
    expect(spotIds(editor)).toEqual([]);
  });
});

describe("routes", () => {
  it("a route alone keeps the URL; going to it changes the URL without a load", () => {
    const editor = editorWith([]);
    setRouteJig(editor, "AssessReview");
    expect(jigEditRoute(editor.route.get())).toBe("AssessReview");
    expect(window.location.pathname).toBe("/start");
    goToRouteJig(editor, { Module: uuid(2) });
    expect(routeModuleId(editor.route.get())).toBe(uuid(2));
    expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}/${uuid(2)}`);
  });

  it("the module frames can open the publish page and the question bank", () => {
    const editor = editorWith([]);
    onAssetEditorMessage(editor, "Publish");
    expect(jigEditRoute(editor.route.get())).toBe("Publish");
    expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}/publish`);
    // A JIG that is not Assess & Review has none.
    onAssetEditorMessage(editor, "OpenQuestionBank");
    expect(jigEditRoute(editor.route.get())).toBe("Publish");
    editor.jig.assessReview.set({ reshuffle_every_play: true, topic: "Colors" });
    onAssetEditorMessage(editor, "OpenQuestionBank");
    expect(jigEditRoute(editor.route.get())).toBe("QuestionBank");
  });
});

it("the introduction video shows until it was closed once in this browser", () => {
  const editor = editorWith([]);
  expect(editor.showOnboarding.get()).toBe(true);
  closeOnboardingForGood(editor);
  expect(editor.showOnboarding.get()).toBe(false);
  expect(localStorage.getItem("onboarding")).toBe("hidden");
  expect(editorWith([]).showOnboarding.get()).toBe(false);
});
