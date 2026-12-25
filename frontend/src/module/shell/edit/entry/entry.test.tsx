import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Asset, AssetId } from "../../../../contract/index";
import { unwrapJi } from "../../../../lib/crash";
import { getResizeInfo } from "../../../../lib/stage";
import { documentFonts } from "../../../../lib/themes";
import { ASSET, EMPTY, fakeApi, JIG_ASSET, JIG_ID, MODULE, RAW, settle, testKind, type KindOptions, type Raw } from "../testing";
import { loadHeaderConfig } from "./base/header-tips";
import { PageBody, pageKind } from "./entry";
import { createEditState } from "./state";
import { createStateOpts } from "./strategy";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");
vi.mock(import("../../../../lib/themes"), async (original) => ({ ...(await original()), documentFonts: vi.fn() }));
vi.mock(import("./base/header-tips"), async (original) => {
  const actual = await original();
  return { ...actual, loadHeaderConfig: vi.fn(actual.loadHeaderConfig) };
});
vi.mock("../../../../ui/player-popup/player-popup", () => ({
  PlayerPopup: (props: { moduleId: string; playerOptions: { Jig: { draft_or_live: string } }; onClose: () => void }) => (
    <button data-testid="popup" onClick={() => props.onClose()}>
      {props.moduleId} {props.playerOptions.Jig.draft_or_live}
    </button>
  ),
}));

let dispose: (() => void) | undefined;
let posted: unknown[] = [];

beforeEach(() => {
  posted = [];
  vi.stubGlobal("ResizeObserver", class { observe = vi.fn(); disconnect = vi.fn(); });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1920, 1080));
  const loaded = () => Promise.resolve();
  vi.mocked(documentFonts).mockReturnValue({ loadFonts: loaded, loadFontsFirst: loaded, loadAllFonts: loaded });
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
    posted.push(message.data);
  });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

const el = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);
  if (found === null) throw new Error(`no ${selector} in ${document.body.innerHTML}`);
  return found;
};
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const byId = (id: string): string => `[data-testid="${id}"]`;
const page = (): string => all('[data-component^="ModulePage"]').map((node) => node.dataset["component"]).join();
const click = (selector: string): void => {
  el(selector).click();
  flush();
  flush();
};
const steps = (): string => all(byId("moduleEditor.stepNav")).map((node) => (node.hasAttribute("data-active") ? "A" : "") + (node.hasAttribute("data-completed") ? "C" : "") || "-").join(" ");

async function mount(raw: Raw = RAW, options: KindOptions = {}, asset: { id: AssetId; asset: Asset } = { id: JIG_ID, asset: JIG_ASSET }) {
  const requests = fakeApi(raw, asset.asset);
  const kind = testKind(options);
  const state = createEditState(kind, createStateOpts<Raw>(asset.id, MODULE));
  dispose = render(() => <PageBody state={state} />, document.body);
  flush();
  const loadingPage = page();
  await settle();
  flush();
  return { requests, kind, state, loadingPage };
}

it("chooses the page element", () => {
  const base = { base: true, previewStep: false, postPreview: false, mainScrollable: true };
  expect(pageKind({ ...base, base: false })).toBe("GridPlain");
  expect(pageKind(base)).toBe("GridResizeScrollable");
  expect(pageKind({ ...base, mainScrollable: false })).toBe("GridResize");
  expect(pageKind({ ...base, previewStep: true })).toBe("GridResizePreview");
  expect(pageKind({ ...base, previewStep: true, postPreview: true })).toBe("GridPlain");
});

it("shows an empty page while loading, then the sections of the step", async () => {
  const { loadingPage } = await mount();
  expect(loadingPage).toBe("ModulePageGridPlain");
  expect(page()).toBe("ModulePageGridResize");
  expect(el("main > div").textContent).toBe("bg main");
  expect(el('[data-component="ModuleSidebar"] article').textContent).toBe("sidebar");
  expect(el(byId("moduleEditor.header")).textContent).toContain("Script & Print");
  expect(el(byId("moduleEditor.header")).textContent).toContain("kind header");
  expect(el('[data-component="ModulePageGridResize"]').textContent).toContain("kind overlay");
  expect(all('[data-component="OverlayContainer"]')).toHaveLength(1);
  expect(steps()).toBe("A - - -");
});

it("shows no section before the stage has a size", async () => {
  vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue(new DOMRect(0, 0, 0, 0));
  await mount();
  expect(page()).toBe("ModulePageGridResize");
  expect(all('[data-component="ModuleSidebar"]')).toEqual([]);
});

it("a step change makes the whole page again and loads the tips again", async () => {
  const { requests } = await mount();
  const before = el('[data-component="ModulePageGridResize"]');
  click(`${byId("moduleEditor.stepNav")}:nth-of-type(3)`);
  await settle();
  expect(steps()).toBe("C - A -");
  expect(before.isConnected).toBe(false);
  expect(requests.filter((request) => request.path.endsWith("/memory.json"))).toHaveLength(2);
});

it("a step opens on the way down: a listener below that stops the click does not stop it", async () => {
  await mount();
  const step = all(byId("moduleEditor.stepNav"))[1];
  const inner = step?.querySelector("section");
  inner?.addEventListener("click", (event) => event.stopPropagation());
  inner?.click();
  flush();
  expect(steps()).toBe("C A - -");
});

it("a locked step does not open", async () => {
  await mount(RAW, { base: () => ({ isStepLocked: (step) => step === "Two" }) });
  click(`${byId("moduleEditor.stepNav")}:nth-of-type(2)`);
  expect(steps()).toBe("A - - -");
});

it("the kind can hide the header help of a step, and only of that step", async () => {
  const tip = (title: string) => ({ default: { title, body: "text" }, tabs: new Map() });
  const config = { title: "Title", steps: [tip("one"), tip("two")] };
  vi.mocked(loadHeaderConfig).mockResolvedValueOnce(config).mockResolvedValueOnce(config);
  await mount(RAW, { base: () => ({ hidesStepHelp: (step) => step === "Two" }) });
  expect(all('[data-component="JigziHelp"]')).toHaveLength(1);
  click(`${byId("moduleEditor.stepNav")}:nth-of-type(2)`);
  await settle();
  flush();
  expect(steps()).toBe("C A - -");
  expect(el(byId("moduleEditor.header")).textContent).toContain("Title");
  expect(all('[data-component="JigziHelp"]')).toHaveLength(0);
});

it("Continue moves on, and is disabled while the kind says so", async () => {
  const { kind } = await mount();
  kind.bases[0]?.canContinue.set(false);
  flush();
  expect(el(byId("moduleEditor.continue")).hasAttribute("disabled")).toBe(true);
  click(byId("moduleEditor.continue"));
  expect(steps()).toBe("A - - -");
  kind.bases[0]?.canContinue.set(true);
  flush();
  click(byId("moduleEditor.continue"));
  expect(steps()).toBe("C A - -");
});

it("canContinueNext that reads the step runs Continue once per click", async () => {
  const continueNext = vi.fn(() => false);
  await mount(RAW, {
    base: (args) => ({ continueNext, canContinueNext: () => args.step.signal() !== "Four" }),
  });
  click(byId("moduleEditor.continue"));
  expect(continueNext).toHaveBeenCalledTimes(1);
  expect(steps()).toBe("C A - -");
});

it("undo takes the last edit back and leaves the author on the step", async () => {
  const { state } = await mount();
  const history = unwrapJi(state.history);
  history.pushModify((raw) => {
    if (raw.content !== null) raw.content.base.instructions.text = "typed";
  });
  click(`${byId("moduleEditor.stepNav")}:nth-of-type(3)`);
  await settle();
  history.undo();
  await settle();
  flush();
  expect(history.getCurrent().content?.base.instructions.text).not.toBe("typed");
  expect(steps()).toBe("C - A -");
});

it("the preview step plays the JIG's module; Done opens the post-preview page, which undo leaves", async () => {
  const { state } = await mount();
  unwrapJi(state.history).pushModify(() => undefined);
  click(byId("moduleEditor.preview"));
  expect(page()).toBe("ModulePagePreview");
  expect(getResizeInfo().scale).toBe(-1);
  expect(el(byId("popup")).textContent).toBe(`${MODULE} Draft`);
  click(byId("popup"));
  expect(all(byId("popup"))).toEqual([]);
  const [again, done] = all('[data-component="PreviewBody"] [data-component="ButtonRect"]');
  again?.click();
  flush();
  expect(all(byId("popup"))).toHaveLength(1);
  done?.click();
  flush();
  flush();
  expect(page()).toBe("ModulePageGridPlain");
  expect(all('[data-component="PostPreview"]')).toHaveLength(1);
  unwrapJi(state.history).undo();
  await settle();
  flush();
  expect(page()).toBe("ModulePagePreview");
});

it("another asset's preview is a frame, and Done goes to the publish page", async () => {
  await mount(RAW, {}, { id: { resourceId: ASSET }, asset: { resource: { id: ASSET } } as never });
  click(byId("moduleEditor.preview"));
  expect(el("iframe").getAttribute("src")).toMatch(new RegExp(`/module/memory/play/resource/${ASSET}/${MODULE}\\?iframe_data=true&draft_or_live=draft$`));
  click('[data-component="ModulePreviewHeader"] [data-component="ButtonRect"]');
  expect(posted).toEqual(["Publish"]);
});

it("answers the first message of the preview frame, and only it, with the content of the editor, in the wasm form", async () => {
  await mount(RAW, {}, { id: { resourceId: ASSET }, asset: { resource: { id: ASSET } } as never });
  click(byId("moduleEditor.preview"));
  const frame = el("iframe") as HTMLIFrameElement;
  const send = vi.fn();
  Object.defineProperty(frame, "contentWindow", { configurable: true, value: window });
  vi.spyOn(window, "postMessage").mockImplementation(send);
  const receive = (data: unknown, source: Window | null = window): void => void window.dispatchEvent(new MessageEvent("message", { data, source }));
  receive("text");
  receive({ data: {} }, null);
  expect(send).not.toHaveBeenCalled();
  receive({ data: {} });
  expect(send).toHaveBeenCalledTimes(1);
  const [message, origin] = send.mock.calls[0] as [{ data: { content: { base: Record<string, unknown> } } }, string];
  expect(origin).toBe(frame.getAttribute("src"));
  expect(message.data.content.base).toMatchObject({ mode: "Lettering", instructions: { always_show: false }, background: undefined });
  expect(message.data.content.base).not.toHaveProperty("question_ids");
  receive({ data: { Complete: ["x", true] } });
  expect(send).toHaveBeenCalledTimes(1);
});

it("a module without content shows the choose page", async () => {
  await mount(EMPTY);
  expect(page()).toBe("ModulePageGridPlain");
  expect(all(byId("moduleEditor.chooseOption")).length).toBeGreaterThan(3);
  click(byId("moduleEditor.chooseOption"));
  await settle();
  flush();
  expect(page()).toBe("ModulePageGridResize");
});
