import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { EmbedHost } from "../../../../../../contract/index";
import { get, mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { createEmbedBoard, VIDEO_ID, youtube } from "../testing";
import { EmbedSelect } from "./select";
import { createEmbedSelect, EMBED_SELECT_ALL, EMBED_SELECT_VIDEO_ONLY } from "./state";

beforeEach(() => {
  stubBrowser();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const all = (id: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="embedSelect.${id}"]`)];
const one = (id: string): HTMLElement => get(`[data-testid="embedSelect.${id}"]`, HTMLElement);
const url = (): HTMLTextAreaElement => get('[data-testid="embedSelect.url"]', HTMLTextAreaElement);
const hasError = (): boolean => one("wrapper").hasAttribute("data-error");
function type(field: HTMLInputElement | HTMLTextAreaElement, text: string): void {
  field.value = text;
  field.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  flush();
}
function click(element: HTMLElement): void {
  element.click();
  flush();
}
function show(typeList = EMBED_SELECT_ALL, ...hosts: readonly EmbedHost[]) {
  const board = createEmbedBoard(...hosts);
  const state = createEmbedSelect(typeList, board.stickers, board.embed);
  mount(() => <EmbedSelect state={state} />);
  return { ...board, state };
}

it("lists the hosts with their pictures and names", () => {
  show(EMBED_SELECT_ALL);
  expect(all("option").map((option) => [option.dataset["host"], option.textContent])).toEqual([
    ["youtube", "YouTube"],
    ["vimeo", "Vimeo"],
    ["google-docs", "Google Doc"],
    ["google-forms", "Google Form"],
    ["google-sheets", "Google Sheet"],
    ["google-slides", "Google Slide"],
    ["quizlet", "Quizlet"],
    ["thinglink", "Thinglink"],
  ]);
  expect(all("optionImage").map(({ dataset, style }) => [dataset["path"], style.outlineStyle])[2]).toEqual(["module/_common/edit/widgets/sidebar/embed/square/google-docs.png", "none"]);
  unmountAll();
  show(EMBED_SELECT_VIDEO_ONLY);
  expect(all("option").map(({ dataset }) => dataset["host"])).toEqual(["youtube", "vimeo"]);
});

it("a click anywhere on an option opens its host once, with an empty link", () => {
  const { saves } = show();
  const option = all("option")[3];
  if (option === undefined) throw new Error("no option");
  click(option);
  expect(all("option")).toEqual([]);
  expect(one("image").dataset["path"]).toBe("module/_common/edit/widgets/sidebar/embed/rectangle/google-forms.png");
  expect(one("wrapper").textContent).toContain("Add a Google Form link");
  expect([url().value, hasError(), all("clip"), saves]).toEqual(["", false, [], []]);
});

it("only the Vimeo field logs what it read", () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
  show(EMBED_SELECT_VIDEO_ONLY);
  const [youtubeOption, vimeoOption] = all("option");
  if (youtubeOption === undefined || vimeoOption === undefined) throw new Error("no option");
  click(vimeoOption);
  type(url(), "x");
  type(url(), "123");
  expect(info.mock.calls).toEqual([["x = Err()"], ['123 = Ok(VimeoUrl("123"))']]);
  unmountAll();
  show(EMBED_SELECT_VIDEO_ONLY, youtube());
  type(url(), "x");
  expect(info).toHaveBeenCalledTimes(2);
});

it("marks a wrong link and keeps its text; a good one removes the mark", () => {
  const { saves } = show(EMBED_SELECT_ALL, youtube());
  expect([url().value, hasError(), all("clip").length]).toEqual([VIDEO_ID, false, 1]);
  const field = url();
  type(field, "wrong");
  expect([url().value, hasError(), all("clip").length]).toEqual(["wrong", true, 0]);
  type(field, "https://youtu.be/7BvLp4VdW1A");
  expect([url() === field, hasError(), all("clip").length]).toEqual([true, false, 1]);
  expect(saves.at(-1)).toEqual([youtube({ url: "https://youtu.be/7BvLp4VdW1A" })]);
});

it("Back shows the hosts, with the one of the embed marked, and Delete deletes the embed", () => {
  const { saves } = show(EMBED_SELECT_ALL, youtube());
  click(one("back"));
  expect([saves, all("option").length]).toEqual([[], 8]);
  const [option] = all("option");
  expect(all("optionImage").map(({ style }) => style.outlineStyle !== "none")).toEqual([true, ...Array<boolean>(7).fill(false)]);
  if (option === undefined) throw new Error("no option");
  click(option);
  expect(url().value).toBe(VIDEO_ID);
  click(one("delete"));
  expect([saves, all("option").length]).toEqual([[[]], 8]);
});

it("shows the times of a clip while the box is checked and the link is good", () => {
  const { saves } = show(EMBED_SELECT_ALL, youtube({ start_at: 65 }));
  const checkbox = (): HTMLInputElement => get('[data-testid="embedSelect.clip"] input', HTMLInputElement);
  const start = (field: string): HTMLInputElement => get(`[data-testid="embedSelect.start"] [data-field="${field}"]`, HTMLInputElement);
  expect([checkbox().checked, start("minutes").value, start("seconds").value, all("end").length]).toEqual([true, "1", "05", 1]);
  type(start("seconds"), "10");
  expect(saves).toEqual([[youtube({ start_at: 70 })]]);
  type(url(), "wrong");
  expect([all("clip").length, all("start").length]).toEqual([0, 0]);
  type(url(), VIDEO_ID);
  click(checkbox());
  expect([all("start").length, all("end").length, saves.at(-1)]).toEqual([0, 0, [youtube()]]);
});

it("no other host has a clip", () => {
  show(EMBED_SELECT_ALL, { Quizlet: { url: "603057919" } });
  expect([url().value, all("clip").length]).toEqual(["603057919", 0]);
});

it.each<EmbedHost>([{ Edpuzzle: { url: "x" } }, { Puzzel: { url: "x" } }, { Sutori: { url: "x" } }])("lists the hosts for a saved %o", (host) => {
  show(EMBED_SELECT_ALL, host);
  expect([all("option").length, all("url").length]).toEqual([8, 0]);
});

it("says what is wrong with a link, and has nothing to delete before there is an embed", () => {
  show();
  const slides = all("option")[5];
  if (slides === undefined) throw new Error("no option");
  click(slides);
  expect(all("delete")).toEqual([]);
  type(url(), "https://docs.google.com/presentation/d/abc/edit");
  expect(hasError()).toBe(true);
  expect(one("wrapper").textContent).toContain("Publish to web");
  type(url(), " ");
  expect(hasError()).toBe(false);
  expect(one("wrapper").textContent).not.toContain("Publish to web");
});

it("says that a clip ends before it starts", () => {
  show(EMBED_SELECT_VIDEO_ONLY, youtube({ start_at: 75, end_at: 60 }));
  expect(document.body.textContent).toContain("The end has to come after the start.");
});
