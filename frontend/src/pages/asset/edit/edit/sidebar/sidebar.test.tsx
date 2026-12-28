// The mounted sidebar: when a page's request opens it, the rows after the JIG is loaded again, and the preview button.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { alefBetWheelBodyExt } from "../../../../../lib/module-body/alef-bet-wheel";
import { getJigSpots, setRouteJig } from "../actions";
import { openSidebar, type AssetEditState } from "../state";
import { editorWith, jigResponse, module, moduleDraft, settle, stubServer } from "../testing";
import { Sidebar } from "./sidebar";

const COVER = module(1, "Cover");
const MEMORY = module(2, "Memory");

let dispose = (): void => undefined;
beforeEach(() => {
  stubServer();
  vi.stubGlobal("ResizeObserver", class {
    observe(): void { /* jsdom has no layout. */ }
    unobserve(): void { /* the same */ }
    disconnect(): void { /* the same */ }
  });
});
afterEach(async () => {
  dispose();
  document.body.innerHTML = "";
  localStorage.clear();
  await settle();
});

async function mount(editor: AssetEditState): Promise<void> {
  const root = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <Sidebar editor={editor} />, root);
  await settle();
}
const isCollapsed = (): boolean | undefined => document.querySelector('[data-component="EditSidebar"]')?.hasAttribute("data-collapsed");

it("a request opens the sidebar over the page, again after each collapse", async () => {
  const editor = editorWith([COVER, null], "QuestionBank");
  await mount(editor);
  expect(isCollapsed()).toBe(true);
  openSidebar(editor);
  flush();
  expect(isCollapsed()).toBe(false);
  expect(editor.route.get()).toEqual({ Jig: [editor.jigId, "QuestionBank"] });
  setRouteJig(editor, "AssessReview");
  flush();
  expect(isCollapsed()).toBe(true);
  openSidebar(editor);
  flush();
  expect(isCollapsed()).toBe(false);
});

it("a request from before the mount does not open it", async () => {
  const editor = editorWith([COVER, null], "QuestionBank");
  openSidebar(editor);
  await mount(editor);
  expect(isCollapsed()).toBe(true);
  openSidebar(editor);
  flush();
  expect(isCollapsed()).toBe(false);
});

it("loading the JIG again shows each module once", async () => {
  const editor = editorWith([COVER, MEMORY, null]);
  await mount(editor);
  const rows = (): number => document.querySelectorAll('[data-testid="jigEditor.spot"], [data-testid="jigEditor.coverSlot"]').length;
  const before = rows();
  expect(before).toBeGreaterThan(0);
  getJigSpots(editor, jigResponse([COVER, MEMORY]));
  flush();
  expect(rows()).toBe(before);
});

it("names each wheel by its game, and asks only for wheels", async () => {
  const server = stubServer();
  const wheels = [module(5, "AlefBetWheel"), module(6, "AlefBetWheel")];
  for (const [at, mode] of (["SayItFast", "WordBuilder"] as const).entries()) {
    const body = { alefBetWheel: alefBetWheelBodyExt.newWithModeAndTheme(mode, "Blank") };
    server.on(`GET /v1/jig/module/draft/${wheels[at]?.id ?? ""}`, { body: { module: { ...moduleDraft(5 + at).module, body } } });
  }
  await mount(editorWith([COVER, MEMORY, ...wheels, null]));
  await settle();
  flush();
  const names = [...document.querySelectorAll('[data-component="SidebarModule"]')].map(({ textContent }) => textContent);
  expect([names[1], names[2], names[3]]).toEqual([expect.stringContaining("Memory Game"), expect.stringContaining("Say it fast"), expect.stringContaining("Word builder")]);
  expect(server.sent.filter((request) => request.includes("/module/draft/"))).toHaveLength(2);
});

it("the preview is one real button, whose click opens the player", async () => {
  const editor = editorWith([COVER, null]);
  await mount(editor);
  const host = document.querySelector<HTMLElement>('[data-component="EditSidebarPreviewButton"]');
  const button = host?.querySelector("button");
  expect(host?.hasAttribute("tabindex")).toBe(false);
  expect(button?.type).toBe("button");
  expect(button?.textContent).toBe("Preview JIG");
  button?.focus();
  expect(document.activeElement).toBe(button);
  expect(editor.playJig.get()).toBeNull();
  button?.click();
  expect(editor.playJig.get()).not.toBeNull();
});
