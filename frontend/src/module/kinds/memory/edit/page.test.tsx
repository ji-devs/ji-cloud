import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { unwrapJi } from "../../../../lib/crash";
import { documentFonts } from "../../../../lib/themes";
import { EditRouter } from "../../../shell/edit/kind/router";
import { fakeApi, settle } from "../../../shell/edit/testing";
import { createState } from "./state";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");
vi.mock(import("../../../../lib/themes"), async (original) => ({ ...(await original()), documentFonts: vi.fn() }));

const NIL = "00000000-0000-0000-0000-000000000000";
let dispose: (() => void) | undefined;

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 1920, 1080));
  const loaded = () => Promise.resolve();
  vi.mocked(documentFonts).mockReturnValue({ loadFonts: loaded, loadFontsFirst: loaded, loadAllFonts: loaded });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  history.replaceState(null, "", "/");
});

const all = <T extends HTMLElement>(testId: string): T[] => [...document.querySelectorAll<T>(`[data-testid="${testId}"]`)];

it("makes cards from a list on the page, and undoes and redoes it", async () => {
  history.replaceState(null, "", `/module/memory/edit/jig/${NIL}/${NIL}`);
  fakeApi();
  let state: ReturnType<typeof createState> | undefined;
  dispose = render(() => <EditRouter kind="Memory" createState={(assetId, moduleId) => (state = createState(assetId, moduleId))} />, document.body);
  flush();
  await settle();
  flush();
  flush();
  expect(all("cards.mainEmpty")).toHaveLength(1);
  const cells = all<HTMLTextAreaElement>("cards.dualListInput");
  [[0, "a"], [1, "b"], [14, "1"], [15, "2"]].forEach(([at, text]) => {
    const cell = unwrapJi(cells[Number(at)]);
    cell.focus();
    cell.value = String(text);
    cell.dispatchEvent(new Event("input", { bubbles: true }));
  });
  flush();
  all("cards.generate")[0]?.click();
  flush();
  const texts = () => all<HTMLTextAreaElement>("cards.cardTextarea").map((field) => field.value);
  expect(texts()).toEqual(["1", "a", "2", "b"]);
  const editorHistory = unwrapJi(state?.history);
  editorHistory.undo();
  await settle();
  flush();
  flush();
  expect(texts()).toEqual([]);
  expect(all("cards.mainEmpty")).toHaveLength(1);
  editorHistory.redo();
  await settle();
  flush();
  flush();
  expect(texts()).toEqual(["1", "a", "2", "b"]);
});
