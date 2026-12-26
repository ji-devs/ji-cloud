// The whole JIG editor page in jsdom: what a teacher meets on the way from the picker to a module and back.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { JigEditRoute, LiteModule } from "../../../../contract/index";
import { OverlayContainer } from "../../../../ui/overlay-container/overlay-container";
import { signIn } from "../ai-creator/testing";
import { AssetEdit } from "./asset-edit";
import { JIG, jigResponse, module, moduleDraft, questionBank, settle, stubServer, uuid, type Server } from "./testing";

const COVER = module(1, "Cover");
const MEMORY = module(2, "Memory");
const POSTER = module(3, "Poster", false);
const DRAFT = `GET /v1/jig/${JIG}/draft`;

let server: Server;
let dispose = (): void => undefined;
beforeEach(async () => {
  server = stubServer();
  for (const n of [1, 2, 3, 4, 9]) server.on(`GET /v1/jig/module/draft/${uuid(n)}`, { body: moduleDraft(n) });
  await signIn();
  Element.prototype.scrollIntoView = () => undefined;
  vi.stubGlobal("ResizeObserver", class {
    observe(): void { /* jsdom has no layout. */ }
    unobserve(): void { /* the same */ }
    disconnect(): void { /* the same */ }
  });
  localStorage.setItem("onboarding", "hidden");
});
afterEach(async () => {
  dispose();
  document.body.innerHTML = "";
  localStorage.clear();
  await settle();
});

async function open(modules: LiteModule[], page: JigEditRoute = "Landing", data: Parameters<typeof jigResponse>[1] = {}): Promise<void> {
  server.on(DRAFT, { body: jigResponse(modules, data) });
  const root = document.body.appendChild(document.createElement("div"));
  dispose = render(
    () => (
      <>
        <AssetEdit assetId={{ JigId: JIG }} route={{ Jig: [JIG, page] }} />
        <OverlayContainer />
      </>
    ),
    root,
  );
  await settle();
}

const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const testId = (id: string): HTMLElement[] => all(`[data-testid="jigEditor.${id}"]`);
function click(element: HTMLElement | undefined): void {
  if (element === undefined) throw new Error("nothing to click");
  element.click();
  flush();
}
/** A message as the open module's editor posts it. */
const post = async (data: unknown, source = document.querySelector("iframe")?.contentWindow ?? null): Promise<void> => {
  window.dispatchEvent(new MessageEvent("message", { data: { data }, source }));
  await settle();
};

it("shows the picker beside the JIG's modules", async () => {
  await open([COVER, MEMORY, POSTER]);
  expect(testId("moduleOption").map((card) => card.dataset["moduleKind"])).toHaveLength(14);
  expect(testId("coverSlot")).toHaveLength(1);
  expect(testId("spot")).toHaveLength(3);
  expect(testId("introVideo")).toHaveLength(0);
  expect(server.sent).toContain(DRAFT);
});

it("a click on a module opens its frame, and Next brings the picker back", async () => {
  await open([COVER, MEMORY]);
  click(testId("spot")[0]);
  await settle();
  expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}/${MEMORY.id}`);
  expect(all("iframe")).toHaveLength(1);
  expect(testId("moduleOption")).toHaveLength(0);
  for (const other of [window, null]) {
    await post("Next", other);
    await post("Publish", other);
  }
  expect(all("iframe"), "another window is not heard").toHaveLength(1);
  await post("Next");
  expect(all("iframe")).toHaveLength(0);
  expect(testId("moduleOption")).toHaveLength(14);
});

it("a click on publish points out the incomplete module, until its editor reports it complete", async () => {
  await open([COVER, POSTER]);
  const incomplete = (): number => all('[data-testid="jigEditor.spot"][data-incomplete]').length;
  expect(incomplete()).toBe(0);
  click(testId("publishLink")[0]);
  await settle();
  expect(incomplete()).toBe(1);
  expect(document.body.textContent).toContain("needs attention");
  click(testId("spot")[0]);
  await settle();
  await post({ Complete: [POSTER.id, true] });
  expect(incomplete()).toBe(0);
});

it("the first visit shows the introduction video", async () => {
  localStorage.clear();
  await open([COVER]);
  expect(testId("introVideo")).toHaveLength(1);
});

it("typing in the title saves the name", async () => {
  await open([COVER]);
  server.on(`PATCH /v1/jig/${JIG}`, { status: 204 });
  const [title] = testId("title");
  const input = title instanceof HTMLInputElement ? title : title?.querySelector("input");
  if (input === null || input === undefined) throw new Error("no title input");
  expect(input.value).toBe("Aleph Bet");
  input.value = "New";
  input.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  await settle();
  expect(server.sent.at(-1)).toBe(`PATCH /v1/jig/${JIG}`);
  expect(server.bodies.at(-1)).toEqual({ displayName: "New" });
});

it.each(["QuestionBank", "AssessReview"] as const)("the %s page opens on its bank, and the picker has every kind", async (page) => {
  server.on(`GET /v1/jig/${JIG}/question-bank/draft`, { body: questionBank(["CardQuiz", "WordPuzzles"]) });
  localStorage.clear();
  await open([COVER, module(4, "CardQuiz")], page, { assessReview: { reshuffle_every_play: true, topic: "Chanukah" } });
  // The introduction does not cover these pages.
  expect(testId("introVideo")).toHaveLength(0);
  expect(document.body.textContent).toContain(page === "QuestionBank" ? "How many nights is Chanukah?" : "Multiple Choice");
  click(testId("spot")[0]);
  await settle();
  await post("Next");
  expect(testId("moduleOption")).toHaveLength(14);
});

it("a module page asked for by its URL opens at once, before the JIG is known", async () => {
  await open([COVER, MEMORY], { Module: uuid(2) });
  expect(server.sent.slice(0, 2)).toEqual([DRAFT, `GET /v1/jig/module/draft/${uuid(2)}`]);
});

it("the gear opens the settings, where a background sound is chosen and saved", async () => {
  await open([COVER]);
  server.on(`PATCH /v1/jig/${JIG}`, { status: 204 });
  click(all('[data-slot="settings"] [data-slot="anchor"]')[0]);
  await settle();
  expect(document.body.textContent).toContain("JIG Settings");
  const pages = all('[data-component="JigSettingsButton"]');
  expect(pages.map((page) => page.textContent.trim())).toEqual(["Add Background Music", "Feedback Effects"]);
  click(pages[0]?.querySelector("button") ?? undefined);
  await settle();
  const sounds = document.querySelectorAll<HTMLInputElement>('[data-component="JigAudioLine"] input[type="checkbox"]');
  click(sounds[0]);
  click(sounds[1]);
  expect([...sounds].slice(0, 3).map((sound) => sound.checked)).toEqual([false, true, false]);
  await settle();
  expect(server.bodies.at(-1)).toMatchObject({ audioBackground: "dancingHappy", theme: "Chalkboard" });
});

it("an old JIG's music, which is not offered any more, is shown as chosen and can be taken away", async () => {
  await open([COVER], "Landing", { audioBackground: "legacyNapTime" });
  server.on(`PATCH /v1/jig/${JIG}`, { status: 204 });
  click(all('[data-slot="settings"] [data-slot="anchor"]')[0]);
  await settle();
  click(all('[data-component="JigSettingsButton"]')[0]?.querySelector("button") ?? undefined);
  await settle();
  const sounds = [...document.querySelectorAll<HTMLInputElement>('[data-component="JigAudioLine"] input[type="checkbox"]')];
  expect([sounds.length, sounds.filter((sound) => sound.checked).length, sounds[0]?.checked]).toEqual([18, 1, true]);
  click(sounds[0]);
  await settle();
  expect(server.bodies.at(-1)).toMatchObject({ audioBackground: null });
});

it("a menu line duplicates the module, and delete asks first", async () => {
  await open([COVER, MEMORY]);
  const line = (text: string): HTMLElement | undefined =>
    all('[data-component="MenuLine"]').find((element) => element.textContent.trim() === text);
  server.on(`GET /v1/jig/module/draft/${MEMORY.id}`, { body: moduleDraft(2) });
  server.on("POST /v1/module/draft", { body: module(9, "Memory") });
  click(line("Duplicate"));
  await settle();
  expect(testId("spot")).toHaveLength(3);
  expect(all("iframe")).toHaveLength(1);
  server.sent.length = 0;
  click(line("Delete"));
  await settle();
  expect(server.sent).not.toContain(`DELETE /v1/module/draft/${MEMORY.id}`);
  server.on("DELETE", { status: 204 });
  click(all("button").find((button) => button.textContent.trim() === "Yes, delete"));
  await settle();
  expect(server.sent).toContain(`DELETE /v1/module/draft/${MEMORY.id}`);
  expect(testId("spot")).toHaveLength(2);
});

it("leaving the page does not stop the save of a setting", async () => {
  await open([COVER]);
  const save = `PATCH /v1/jig/${JIG}`;
  const release = server.hold(save, { status: 204 });
  click(all('[data-slot="settings"] [data-slot="anchor"]')[0]);
  await settle();
  click(all('[data-component="JigSettingsButton"] button')[0]);
  await settle();
  click(all('[data-component="JigAudioLine"] input[type="checkbox"]')[0]);
  await settle();
  expect(server.sent.at(-1)).toBe(save);
  dispose();
  await settle();
  expect(server.aborted).toEqual([]);
  release();
});

it("leaving the page during a duplicate still creates its module", async () => {
  await open([COVER, MEMORY]);
  const release = server.hold(`GET /v1/jig/module/draft/${MEMORY.id}`, { body: moduleDraft(2) });
  server.on("POST /v1/module/draft", { body: module(9, "Memory") });
  click(all('[data-component="MenuLine"]').find((element) => element.textContent.trim() === "Duplicate"));
  await settle();
  dispose();
  release();
  await settle();
  expect(server.aborted).toEqual([]);
  expect(server.sent.at(-1)).toBe("POST /v1/module/draft");
});

/** Runs `then` between the capture listeners of `element` and the bubble phase, where a click of a mouse runs the page's updates. */
function afterCapture(element: HTMLElement | undefined, then: () => void): void {
  element?.addEventListener("click", then, { capture: true });
}

it("the add button of a mouse click leaves the picker open: the row it belongs to is replaced before the click reaches it", async () => {
  window.history.replaceState(null, "", "/start");
  await open([COVER, MEMORY, POSTER]);
  const [add] = all('[data-slot="add"]');
  afterCapture(add, () => flush());
  click(add);
  await settle();
  expect(testId("spot")).toHaveLength(4);
  expect(testId("moduleOption")).toHaveLength(14);
  expect(window.location.pathname).toBe(`/asset/edit/jig/${JIG}`);
});

it("a click on the menu or the drag handle of a row does not open the row", async () => {
  window.history.replaceState(null, "", "/start");
  await open([COVER, MEMORY]);
  const row = testId("spot")[0]?.closest('[data-component="SidebarModule"]');
  for (const selector of ['[data-component="MenuKebab"] [data-slot="anchor"]', '[data-slot="reorder"]']) {
    click(row?.querySelector<HTMLElement>(selector) ?? undefined);
    await settle();
  }
  expect(all("iframe")).toHaveLength(0);
  expect(window.location.pathname).toBe("/start");
});

it("a click on the menu inside the publish window goes to the publish window first", async () => {
  await open([COVER, POSTER]);
  const menu = testId("publishLink")[0]?.querySelector<HTMLElement>('[data-component="MenuKebab"] [data-slot="anchor"]') ?? undefined;
  let highlightedBefore = false;
  afterCapture(menu, () => {
    flush();
    highlightedBefore = all("[data-incomplete]").length > 0;
  });
  click(menu);
  expect(highlightedBefore).toBe(true);
});

it("Back and Forward in the browser open the pages of the editor again", async () => {
  window.history.replaceState(null, "", `/asset/edit/jig/${JIG}`);
  await open([COVER, MEMORY], { Module: MEMORY.id });
  expect(document.querySelector("iframe")).not.toBeNull();
  window.dispatchEvent(new PopStateEvent("popstate"));
  await settle();
  expect(document.querySelector("iframe")).toBeNull();
  window.history.replaceState(null, "", `/asset/edit/jig/${JIG}/${MEMORY.id}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
  await settle();
  expect(document.querySelector("iframe")).not.toBeNull();
});
