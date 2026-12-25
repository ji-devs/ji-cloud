import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { byText, click, component, hasComponent, mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { settle } from "../../../../../shell/edit/testing";
import { requestSource } from "../actions";
import { selectAlphabet } from "../alphabets";
import { texts } from "../../../components/testing";
import { ALPHABET_ID, createTestBase, item, stubApi, summary, type SentRequest } from "../testing";
import type { FontResult } from "./font";
import { TracingOverlay } from "./overlay";

const mock = vi.hoisted(() => ({ parseFont: vi.fn(), readFont: vi.fn() }));
vi.mock(import("./font"), async (original) => ({ ...(await original()), ...mock }));
vi.mock(import("../../../../../../lib/auth"), async (original) => ({ ...(await original()), getUser: () => null }));

let sent: SentRequest[] = [];
beforeEach(() => {
  mock.parseFont.mockReset();
  mock.readFont.mockReset();
  sent = stubApi(({ method }) => (method === "POST" ? [409, {}] : [200, { alphabets: [summary("Russian"), summary("Zulu", { id: "z", hidden: true })] }]));
  stubBrowser();
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(content: Parameters<typeof createTestBase>[0] = {}) {
  const test = createTestBase(content);
  mount(() => <TracingOverlay base={test.base} />);
  return test;
}
function openAdd() {
  const test = open();
  selectAlphabet(test.base, "add");
  flush();
  return test;
}
function type(element: Element | null | undefined, value: string): void {
  if (!(element instanceof HTMLInputElement)) throw new Error("no input");
  element.value = value;
  element.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}
async function pickFont(result: FontResult | Error, size = 10): Promise<void> {
  const file = component("TracingAddLanguage").querySelector('input[type="file"]');
  if (file === null) throw new Error("no file input");
  if (result instanceof Error) mock.parseFont.mockImplementation(() => { throw result; });
  else mock.readFont.mockReturnValue(result);
  const font = new File(["x"], "a.ttf");
  Object.defineProperty(font, "size", { value: size });
  Object.defineProperty(file, "files", { value: [font], configurable: true });
  file.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
  flush();
}
const radio = (text: string): HTMLInputElement => {
  const label = [...document.querySelectorAll("label")].find(({ textContent }) => textContent.trim() === text);
  const input = label?.querySelector("input");
  if (input === null || input === undefined) throw new Error(`no radio ${text}`);
  return input;
};
const submitButton = (): HTMLButtonElement => {
  const button = byText("Add language and draw strokes").closest("button");
  if (button === null) throw new Error("no button");
  return button;
};
const nameInput = (): Element | null => document.querySelector('input[maxlength="40"]');
const BOTH: FontResult = { script: "Cyrillic", hasBothCases: true, glyphs: [{ label: "Б", case: "upper", outline: "M0 0 L1 1" }, { label: "б", case: "lower", outline: "M0 0 L1 1" }] };

it("asks before it replaces the items", () => {
  const { base, labels } = open({ items: [item("A"), item("B")] });
  const ask = (): void => {
    requestSource(base, { BuiltIn: { set: "Numbers", case: "Upper" } });
    flush();
  };
  ask();
  expect(component("ModalConfirm").textContent).toContain("Replace the 2 items in this activity?");
  click(byText("Cancel"));
  expect([hasComponent("ModalConfirm"), labels()]).toEqual([false, ["A", "B"]]);
  ask();
  click(byText("Replace"));
  expect([hasComponent("ModalConfirm"), labels(), base.tab.get()]).toEqual([false, [], "numbers"]);
});

it("adds a language from a font, with or without its capitals", async () => {
  openAdd();
  expect(document.activeElement).toBe(nameInput());
  type(nameInput(), " Russian ");
  expect(submitButton().disabled).toBe(true);
  await pickFont(BOTH);
  expect([document.querySelector('[role="status"]')?.textContent, submitButton().disabled, radio("Yes").checked]).toEqual(["2 letters found", false, true]);
  radio("No").click();
  flush();
  expect(document.querySelector('[role="status"]')?.textContent).toBe("1 letters found");
  expect(texts(document.querySelector('[role="status"]'))).toEqual(["1", " ", "letters found"]);
  click(submitButton());
  await settle();
  flush();
  expect(sent.find(({ method }) => method === "POST")?.body).toMatchObject({ name: "Russian", direction: "ltr", has_case: false, glyphs: [{ label: "б", case: null }] });
  expect(document.querySelector('[role="alert"]')?.textContent).toBe("A language with this name already exists.");
});

it("the direction is that of the last font, until the teacher chooses one", async () => {
  openAdd();
  await pickFont({ script: "Hebrew", hasBothCases: false, glyphs: [{ label: "א", case: null, outline: "M0 0" }] });
  expect(radio("Right → left").checked).toBe(true);
  await pickFont(BOTH);
  expect(radio("Left → right").checked).toBe(true);
  radio("Right → left").click();
  flush();
  await pickFont(BOTH);
  expect(radio("Right → left").checked).toBe(true);
});

it.each<[string, FontResult | Error, number]>([
  ["The font file is larger than 10 MB.", BOTH, 10 * 1024 * 1024 + 1],
  ["No letters were found in this font.", { script: "", glyphs: [], hasBothCases: false }, 10],
  ["This font file could not be read.", new Error("Unsupported OpenType signature"), 10],
])("says: %s", async (text, result, size) => {
  openAdd();
  await pickFont(result, size);
  expect([document.querySelector('[role="alert"]')?.textContent, document.querySelector('[role="status"]')]).toEqual([text, null]);
});

it("pictures need a name each", () => {
  const { base } = openAdd();
  type(nameInput(), "Mine");
  radio("Upload letter pictures").click();
  flush();
  const dialog = base.dialog.get();
  if (dialog?.kind !== "add") throw new Error("no dialog");
  dialog.add.pictures.set([{ id: "1", url: "/1.png" }, { id: "2", url: "/2.png" }]);
  flush();
  type(document.querySelector('[aria-label="Letter 1"]'), "a");
  expect(submitButton().disabled).toBe(true);
  type(document.querySelector('[aria-label="Letter 2"]'), "b");
  expect(submitButton().disabled).toBe(false);
  document.querySelector<HTMLElement>('[aria-label="Remove letter 1"]')?.click();
  flush();
  expect([dialog.add.pictures.get().map(({ id }) => id), document.querySelector<HTMLInputElement>('[aria-label="Letter 1"]')?.value]).toEqual([["2"], "b"]);
  dialog.add.saving.set(true);
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  expect(base.dialog.get()).not.toBeNull();
  dialog.add.uploading.set(true);
  flush();
  expect([submitButton().disabled, document.querySelector('[role="status"]')?.textContent]).toEqual([true, "Uploading…"]);
});

it("closes by Escape, by ✕ and by Cancel", () => {
  const { base } = openAdd();
  const close = [
    () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
    () => document.querySelector<HTMLElement>('[aria-label="Close"]')?.click(),
    () => byText("Cancel").click(),
  ];
  for (const act of close) {
    selectAlphabet(base, "add");
    flush();
    expect(hasComponent("TracingAddLanguage")).toBe(true);
    act();
    flush();
    expect(hasComponent("TracingAddLanguage")).toBe(false);
  }
});

it("an admin hides a language and shows it again", async () => {
  const { base } = open();
  selectAlphabet(base, "manage");
  flush();
  expect(byText("No languages have been added yet.")).toBeDefined();
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Close");
  await settle();
  flush();
  expect([...component("TracingManageLanguages").querySelectorAll("li")].map(({ textContent }) => textContent)).toEqual(["RussianHide", "ZuluHiddenUnhide"]);
  click(byText("Hide"));
  click(byText("Unhide"));
  await settle();
  flush();
  expect(sent.filter(({ method }) => method === "POST").map(({ path }) => path)).toEqual([`/${ALPHABET_ID}/hide`, "/z/unhide"]);
  expect(document.querySelector('[role="alert"]')?.textContent).toBe("A language with this name already exists.");
});
