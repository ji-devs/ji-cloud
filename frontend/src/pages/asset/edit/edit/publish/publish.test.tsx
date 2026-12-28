// The publish page in jsdom: what the form saves and when, who may publish, and what follows.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Asset, JigData, ResourceResponse } from "../../../../../contract/index";
import * as analytics from "../../../../../lib/analytics";
import { api } from "../../../../../lib/api";
import { initUser, setUser } from "../../../../../lib/auth";
import { resetPortingDefects } from "../../../../../lib/crash";
import { setLimits } from "../../../../../lib/limits";
import { byText, get, unmountAll } from "../../../../../ui/overlay/testing";
import { toastOnErr } from "../../../../../ui/toasts/toasts";
import { navigateToPublish } from "../actions";
import { courseResponse, JIG, jigResponse, module, playlistResponse, resourceResponse, settle, stubServer, type Server } from "../testing";
import { AFFILIATION, AGES, byTestId, CHANUKAH, choose, click, editorWithAsset, has, HOLIDAYS, openPublish, publishServer, RESOURCE_TYPE, textsOf, type } from "./testing";

vi.mock(import("../../../../../ui/toasts/toasts"), { spy: true });

const LOAD = ["GET /v1/category", "GET /v1/metadata"];
const PATCH = `PATCH /v1/jig/${JIG}`;
const PROFILE = "GET /v1/user/me/profile";
const PUBLISH = `PUT /v1/jig/${JIG}/draft/publish`;
const DRAFT = `GET /v1/jig/${JIG}/draft`;
async function typeInto(selector: string, value: string): Promise<void> {
  const field = get(selector, HTMLInputElement);
  field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
}
const submit = (): HTMLElement => byTestId("submit");

// The entry does this before any page; signed out.
beforeAll(async () => {
  stubServer();
  await initUser({ client: api });
});
beforeEach(() => {
  setLimits({});
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(async () => {
  unmountAll();
  await settle();
  setUser(null);
  resetPortingDefects();
  vi.restoreAllMocks();
});

function jig(data: Partial<JigData> = {}, publishedAt: string | null = null): Asset {
  return { jig: { ...jigResponse([module(1, "Cover")], data), publishedAt } };
}

function withLink(): ResourceResponse {
  const resource = resourceResponse();
  const link = { id: module(9, "Cover").id, displayName: "Worksheet", resourceTypeId: RESOURCE_TYPE, link: "https://example.org" };
  return { ...resource, resourceData: { ...resource.resourceData, additionalResources: [link] } };
}

async function open(asset: Asset, jigs = 0): Promise<Server> {
  const server = publishServer(asset, jigs);
  await openPublish(editorWithAsset(asset));
  return server;
}

describe("the load", () => {
  it("waits for the draft and both answers, and saves nothing by itself", async () => {
    const asset = jig({ ageRanges: [AGES[0]] });
    const server = publishServer(asset);
    const editor = editorWithAsset(asset);
    editor.isLoaded.set(false);
    await openPublish(editor);
    expect(server.sent).toEqual([]);
    const release = server.hold("GET /v1/metadata", { status: 500 });
    editor.isLoaded.set(true);
    await settle();
    expect(server.sent).toEqual(LOAD);
    expect(has('[data-component="WindowLoaderBlock"]')).toBe(true);
    expect(has('[data-component="EditPublish"]')).toBe(false);
    unmountAll();
    release();
    expect((await open(asset)).sent).toEqual(LOAD);
    expect(byTestId("name")).toHaveProperty("value", "Aleph Bet");
  });

  it("the first visit makes a JIG public and for everyone, and keeps its age ranges", async () => {
    const server = await open(jig({ ageRanges: [AGES[0]], affiliations: [], privacyLevel: "unlisted" }));
    await type("name", "A");
    expect(server.bodies.at(-1)).toMatchObject({ displayName: "A", ageRanges: [AGES[0]], affiliations: [AFFILIATION], privacyLevel: "public" });
  });

  it.each([
    ["was here before", { affiliations: [AFFILIATION] }, null],
    ["is published", { affiliations: [] }, "2024-05-01T12:30:00Z"],
  ] as const)("a JIG that %s keeps its choices", async (_name, data, publishedAt) => {
    const server = await open(jig({ ageRanges: [AGES[0]], privacyLevel: "unlisted", affiliations: [...data.affiliations] }, publishedAt));
    expect(byTestId("age").textContent).toContain("Ages 3-4");
    await type("name", "A");
    expect(server.bodies.at(-1)).toMatchObject({ ageRanges: [AGES[0]], affiliations: data.affiliations, privacyLevel: "unlisted" });
  });

  it("a course loads the same and saves nothing", async () => {
    expect((await open({ course: courseResponse([]) })).sent).toEqual(LOAD);
    expect(has('[data-slot="age"]')).toBe(false);
    expect(has('[data-slot="catagories-select"]')).toBe(false);
    expect(has('[data-component="InputHoursMinutes"]')).toBe(true);
  });
});

describe("publishing", () => {
  it("without an age range marks the field, says so and sends nothing", async () => {
    const server = await open(jig({ displayName: "", language: "" }));
    await click(submit());
    expect(server.sent).toEqual(LOAD);
    expect(byTestId("error").textContent).toBe("Please fill in the missing information.");
    for (const slot of ["name", "language", "age"]) expect(has(`[data-slot="${slot}"][data-error], [data-slot="${slot}"] [data-error]`), slot).toBe(true);
    expect(has('[data-slot="description"][data-error]')).toBe(false);
  });

  it("a JIG: profile, draft, publication, profile, draft; then the page after it", async () => {
    const event = vi.spyOn(analytics, "event");
    const server = await open(jig());
    await choose("age", "Ages 5-6");
    await click(submit());
    expect(event.mock.calls).toEqual([["Jig Edit Publish"]]);
    expect(server.sent.slice(3)).toEqual([PROFILE, PATCH, PUBLISH, PROFILE, DRAFT]);
    expect(server.bodies[4]).toMatchObject({ ageRanges: [AGES[1]] });
    expect(byTestId("done").textContent).toContain("Your JIG is live!");
    expect(textsOf('[data-component="PostPublishAction"]')).toEqual(["Share JIG", "Create a new JIG", "Play JIG"]);
  });

  it("an account at its limit gets the dialog before anything is saved", async () => {
    const server = await open(jig(), 3);
    await choose("age", "Ages 5-6");
    await click(submit());
    expect(server.sent.slice(3)).toEqual([PROFILE]);
    expect(byText("Wanting to publish more JIGs? Upgrade to Pro to publish unlimited JIGs.")).toBeTruthy();
    expect(has('[data-component="EditPublish"]')).toBe(true);
  });

  it("a JIG that is live already passes the limit", async () => {
    const server = await open(jig({ ageRanges: [AGES[0]] }, "2024-05-01T12:30:00Z"), 3);
    await click(submit());
    expect(server.sent.slice(2)).toEqual([PROFILE, PATCH, PUBLISH, PROFILE, DRAFT]);
  });

  it("a refusal by the server gets the same dialog, after the draft is saved", async () => {
    const server = await open(jig());
    server.on(PUBLISH, { status: 402, body: {} });
    await choose("age", "Ages 5-6");
    await click(submit());
    expect(server.sent.slice(3)).toEqual([PROFILE, PATCH, PUBLISH]);
    expect(byText("Wanting to publish more JIGs? Upgrade to Pro to publish unlimited JIGs.")).toBeTruthy();
    expect(has('[data-component="EditPublish"]')).toBe(true);
  });

  it("the button is off with an unfinished module or without a cover, until that has changed", async () => {
    const asset: Asset = { jig: jigResponse([module(1, "Cover"), module(2, "Memory", false)]) };
    publishServer(asset);
    const editor = editorWithAsset(asset);
    await openPublish(editor);
    expect(submit()).toHaveProperty("disabled", true);
    // What the sidebar does when the activity says it is finished.
    editor.spots.get()[1]?.isIncomplete.set(false);
    await settle();
    expect(submit()).toHaveProperty("disabled", false);
    unmountAll();
    const playlist = playlistResponse([]);
    await open({ playlist: { ...playlist, playlistData: { ...playlist.playlistData, cover: null } } });
    expect(submit()).toHaveProperty("disabled", true);
  });

  it.each([
    ["playlist", { playlist: playlistResponse([]) }, "Your playlist is live!", ["Share playlist", "Create a new playlist", "View playlist"]],
    ["resource", { resource: withLink() }, "Your resource is live!", ["Create a new resource", "View my resources"]],
  ] as const)("a %s: profile, draft, publication and draft", async (kind, asset, title, actions) => {
    const server = await open(asset);
    await choose("age", "Ages 3-4");
    await click(submit());
    const path = `/v1/${kind}/${JIG}`;
    expect(server.sent.slice(3)).toEqual([PROFILE, `PATCH ${path}`, `PUT ${path}/draft/publish`, `GET ${path}/draft`]);
    expect(byTestId("done").textContent).toContain(title);
    expect(textsOf('[data-component="PostPublishAction"]')).toEqual(actions);
  });

  it("a resource without a file or a link is not published, and says so", async () => {
    const server = await open({ resource: resourceResponse() });
    await click(submit());
    expect(byTestId("error").textContent).toBe("Please fill in the missing information.");
    await choose("age", "Ages 3-4");
    await click(submit());
    expect(byTestId("error").textContent).toBe("Please add a file or a link first.");
    expect(server.sent.slice(3)).toEqual([]);
  });

  it("a course that was made unlisted stays so", async () => {
    const course = courseResponse([]);
    const server = await open({ course: { ...course, courseData: { ...course.courseData, privacyLevel: "unlisted" } } });
    await typeInto('[data-field="hours"]', "1");
    expect(server.bodies.at(-1)).toMatchObject({ privacyLevel: "unlisted" });
  });

  it("a course is published without age ranges, with its duration", async () => {
    const server = await open({ course: courseResponse([]) });
    await typeInto('[data-field="hours"]', "1");
    await typeInto('[data-field="minutes"]', "30");
    expect(server.bodies.at(-1)).toMatchObject({ duration: 90 });
    await click(submit());
    expect(server.sent).toContain(`PUT /v1/course/${JIG}/draft/publish`);
    expect(byTestId("done").textContent).toContain("Your course is live!");
  });

  it("End in the sidebar brings the form back after a publication", async () => {
    const asset = jig({ ageRanges: [AGES[0]] });
    publishServer(asset);
    const editor = editorWithAsset(asset);
    await openPublish(editor);
    await click(submit());
    expect(has('[data-component="EditPublish"]')).toBe(false);
    navigateToPublish(editor);
    await settle();
    expect(has('[data-component="EditPublish"]')).toBe(true);
  });

  it("a course without a name is told to fill it in", async () => {
    const server = await open({ course: courseResponse([]) });
    await type("name", "");
    await click(submit());
    expect(byTestId("error")).toBeTruthy();
    expect(server.sent).toEqual([...LOAD, `PATCH /v1/course/${JIG}`]);
  });

  it("a refused save is told, and nothing is published", async () => {
    const asset = jig();
    const server = publishServer(asset);
    server.on(PATCH, { status: 500 });
    await openPublish(editorWithAsset(asset));
    await type("name", "A");
    expect(toastOnErr).toHaveBeenLastCalledWith(expect.objectContaining({ ok: false }));
    await choose("age", "Ages 5-6");
    await click(submit());
    expect(server.sent).not.toContain(PUBLISH);
    expect(has('[data-component="EditPublish"]')).toBe(true);
  });
});

describe("the fields", () => {
  it("the public switch saves unlisted, and says that the link still works", async () => {
    const server = await open(jig());
    expect(has('[data-testid="publish.publicHint"]')).toBe(false);
    await click(byTestId("public"));
    expect(server.bodies.at(-1)).toMatchObject({ privacyLevel: "unlisted" });
    expect(byTestId("publicHint").textContent).toBe("It won’t show up in search, but anyone with the link can open it.");
    await click(byTestId("public"));
    expect(server.bodies.at(-1)).toMatchObject({ privacyLevel: "public" });
    expect(has('[data-testid="publish.publicHint"]')).toBe(false);
  });

  it("only a JIG has the switches for direction and scoring", async () => {
    const server = await open(jig());
    await click(byTestId("scoring"));
    expect(server.bodies.at(-1)).toMatchObject({ defaultPlayerSettings: { direction: "ltr", scoring: false } });
    unmountAll();
    await open({ playlist: playlistResponse([]) });
    expect(document.querySelectorAll('[data-slot="public"]')).toHaveLength(1);
  });

  it("name, description and language save the whole draft each time", async () => {
    const server = await open(jig());
    await type("name", "A");
    await type("name", "AB");
    await type("description", "D");
    await choose("language", "Hebrew");
    expect(server.sent.slice(2)).toEqual([PATCH, PATCH, PATCH, PATCH]);
    expect(server.bodies.slice(2)).toMatchObject([{ displayName: "A" }, { displayName: "AB" }, { displayName: "AB", description: "D" }, { language: "he", description: "D" }]);
  });

  it("what is typed during a save is saved once after it", async () => {
    const server = await open(jig());
    const answer = server.hold(PATCH, { status: 204 });
    await type("name", "A");
    await type("name", "AB");
    await type("name", "ABC");
    expect(server.sent.slice(2)).toEqual([PATCH]);
    answer();
    await settle();
    expect(server.aborted).toEqual([]);
    expect(server.bodies.slice(2)).toMatchObject([{ displayName: "A" }, { displayName: "ABC" }]);
  });

  it("each age range is saved as it is chosen", async () => {
    const server = await open(jig());
    await choose("age", "Ages 3-4");
    await choose("age", "Ages 5-6");
    expect(server.sent.slice(2)).toEqual([PATCH, PATCH]);
    expect(byTestId("age").textContent).toContain("Ages 3-4, Ages 5-6");
    expect(server.bodies.at(-1)).toMatchObject({ ageRanges: [...AGES] });
  });

  it("keywords show with their parents, the field counts them, and a removal saves", async () => {
    const server = await open(jig({ categories: [HOLIDAYS, CHANUKAH] }));
    expect(textsOf('[data-component="PillClose"]')).toEqual(["Holidays ×", "Holidays/Chanukah ×"]);
    expect(byTestId("categories")).toHaveProperty("value", "Holidays +1");
    await click(get('[data-component="PillCloseDelete"]', HTMLElement));
    expect(server.bodies.at(-1)).toMatchObject({ categories: [CHANUKAH] });
    expect(byTestId("categories")).toHaveProperty("value", "Holidays/Chanukah");
  });

  it("an Assess & Review JIG keeps its age ranges and marks the filled-in fields", async () => {
    const server = await open(jig({ ageRanges: [AGES[0]], assessReview: { reshuffle_every_play: true, topic: "Colors" } }));
    await type("name", "A");
    expect(server.bodies.at(-1)).toMatchObject({ ageRanges: [AGES[0]] });
    expect(document.body.textContent).toContain("✓ Saved to My JIGs as a draft");
    expect(document.body.textContent).toContain("from your brief");
  });
});

describe("the ways out", () => {
  it("Publish later goes to the editor's landing page; a resource to the gallery", async () => {
    await open(jig());
    await click(get('[data-slot="publish-later"]', HTMLElement));
    expect(location.pathname).toBe(`/asset/edit/jig/${JIG}`);
    unmountAll();
    await open({ resource: resourceResponse() });
    await click(get('[data-slot="publish-later"]', HTMLElement));
    expect(location.pathname).toBe("/asset/edit/resource-gallery");
  });

  it("the pen opens the cover, also in the address; without a cover it goes to the landing page", async () => {
    const asset = jig();
    publishServer(asset);
    const editor = editorWithAsset(asset);
    await openPublish(editor);
    await click(get('[data-slot="edit-cover"]', HTMLElement));
    expect(editor.route.get()).toEqual({ Jig: [JIG, { Module: module(1, "Cover").id }] });
    expect(location.pathname).toBe(`/asset/edit/jig/${JIG}/${module(1, "Cover").id}`);
    unmountAll();
    await open({ jig: jigResponse([module(2, "Memory")]) });
    await click(get('[data-slot="edit-cover"]', HTMLElement));
    expect(location.pathname).toBe(`/asset/edit/jig/${JIG}`);
  });

  it("a publication ends after its form is gone", async () => {
    const asset = jig();
    const server = publishServer(asset);
    await openPublish(editorWithAsset(asset));
    await choose("age", "Ages 5-6");
    const release = server.hold(PUBLISH, { status: 204 });
    await click(submit());
    unmountAll();
    release();
    await settle();
    expect(server.sent.slice(3)).toEqual([PROFILE, PATCH, PUBLISH, PROFILE, DRAFT]);
  });

  it("Play after publishing plays the asset with the default options", async () => {
    const asset = { playlist: playlistResponse([]) };
    publishServer(asset);
    const editor = editorWithAsset(asset);
    await openPublish(editor);
    await choose("age", "Ages 3-4");
    await click(submit());
    await click(byText("View playlist"));
    expect(editor.playJig.get()).not.toBeNull();
  });
});
