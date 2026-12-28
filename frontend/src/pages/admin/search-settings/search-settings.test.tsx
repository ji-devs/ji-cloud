import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures, type SearchSettingsResponse } from "../../../contract/index";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { Answer, buttonOf, cleanUp, press, settle, startServer, takeSent, toastTexts, type FakeServer } from "../users/testing";
import { hasUnsaved } from "../unsaved";
import { SearchSettingsPage } from "./search-settings";

const LOAD = "GET /v1/admin/search-settings";
const SAVE = "PATCH /v1/admin/search-settings";
const SETTINGS: SearchSettingsResponse = {
  ...fixtures.searchSettingsResponse,
  contentTranslationEnabled: false,
  contentTranslationLanguages: ["en", "iw"],
  contentTranslationCharBudget: 2_000_000,
};

let server: FakeServer;
const texts = (): string => document.body.textContent.replace(/\s+/g, " ");
const budget = (): HTMLInputElement => get('input[inputmode="numeric"]', HTMLInputElement);
const type = async (text: string): Promise<void> => {
  budget().value = text;
  budget().dispatchEvent(new InputEvent("input", { bubbles: true }));
  await settle();
};
const language = (name: string): HTMLInputElement => {
  const box = [...document.querySelectorAll('[data-component="InputCheckbox"]')].find((each) => each.textContent.trim() === name);
  return get("input", HTMLInputElement, box);
};
const translation = (): HTMLInputElement => get('[role="switch"]', HTMLInputElement);
const open = async (): Promise<void> => {
  mount(() => <SearchSettingsPage />);
  await settle();
  takeSent(server);
};

beforeEach(() => {
  stubBrowser();
  server = startServer();
  server.answers[LOAD] = SETTINGS;
});
afterEach(() => {
  cleanUp();
  vi.unstubAllGlobals();
});

it("shows the saved settings, what was used of the budget, and the estimate", async () => {
  mount(() => <SearchSettingsPage />);
  expect(texts()).toContain("Loading…");
  await settle();
  expect(server.sent).toEqual([LOAD]);
  expect([budget().value, language("Hebrew").checked, language("French").checked]).toEqual(["2000000", true, false]);
  expect(translation().checked).toBe(false);
  expect(texts()).toContain("Saved setting: off");
  expect(texts()).toContain("2,000,000 characters, about $40.00 at $20 per million characters");
  // 125,000 of 2,000,000 is 6.25%, which Rust writes with an even last digit.
  expect(texts()).toContain("Characters used so far: 125,000 of 2,000,000 (6.2%) — $2.50 spent");
  expect([...document.querySelectorAll("dd")].map((value) => value.textContent)).toEqual(["1,200", "2,500,000", "$50.50"]);
});

it.each([["a refusal", undefined], ["an answer without the settings", {}]])("says why the settings did not load: %s", async (_, answer) => {
  server.answers = answer === undefined ? {} : { [LOAD]: answer };
  mount(() => <SearchSettingsPage />);
  await settle();
  expect(texts()).toContain("Couldn't load the search settings: ");
  expect(texts()).not.toContain("Loading…");
});

it("saves only what changed, and shows the answer", async () => {
  await open();
  await press(buttonOf("Save"));
  expect([server.sent, toastTexts().at(-1)]).toEqual([[], "Nothing to save"]);
  expect(hasUnsaved()).toBe(false);
  await press(language("French"));
  await press(language("English"));
  expect(hasUnsaved()).toBe(true);
  await type("3,000");
  server.answers[SAVE] = { ...SETTINGS, contentTranslationLanguages: ["iw", "fr"], contentTranslationCharBudget: 3000 };
  await press(buttonOf("Save"));
  const [sent = ""] = takeSent(server);
  expect(JSON.parse(sent.slice(SAVE.length))).toEqual({ contentTranslationLanguages: ["iw", "fr"], contentTranslationCharBudget: 3000 });
  expect([toastTexts().at(-1), budget().value]).toEqual(["Search settings saved", "3000"]);
  expect(hasUnsaved()).toBe(false);
});

it("refuses a budget that is no whole number, below the form and below the field", async () => {
  await open();
  await type("many");
  expect(hasUnsaved()).toBe(true);
  await press(buttonOf("Save"));
  expect([...document.querySelectorAll("p")].filter((text) => text.textContent === "The character budget must be a whole number, zero or more.")).toHaveLength(2);
  expect(server.sent).toEqual([]);
});

it("resets the characters used after a question, and keeps what is not saved", async () => {
  await open();
  await type("5");
  await press(buttonOf("Reset characters used"));
  server.answers[SAVE] = { ...SETTINGS, contentTranslationCharsUsed: 0 };
  await press(buttonOf("Reset"));
  const [sent = ""] = takeSent(server);
  expect(JSON.parse(sent.slice(SAVE.length))).toEqual({ resetCharsUsed: true });
  expect([toastTexts().at(-1), budget().value]).toEqual(["Characters used reset to zero", "5"]);
  expect(texts()).toContain("Characters used so far: 0 of 2,000,000 (0.0%)");
});

it("shows a failed save under the form, and can save again", async () => {
  await open();
  await type("5");
  server.answers[SAVE] = new Answer(500, {});
  await press(buttonOf("Save"));
  expect(texts()).toContain("Couldn't save the search settings: The server couldn’t do that. Please try again.");
  takeSent(server);
  await press(buttonOf("Save"));
  expect(server.sent).toHaveLength(1);
});

it("turns the translation on after a question about the costs", async () => {
  await open();
  await press(translation());
  await press(buttonOf("Cancel"));
  expect([translation().checked, document.querySelector('[data-component="ModalConfirm"]')]).toEqual([false, null]);
  await press(translation());
  await press(buttonOf("Turn on"));
  expect([translation().checked, server.sent]).toEqual([true, []]);
  server.answers[SAVE] = { ...SETTINGS, contentTranslationEnabled: true };
  await press(buttonOf("Save"));
  expect(server.sent).toEqual([`${SAVE} {"contentTranslationEnabled":true}`]);
  await press(translation());
  expect([translation().checked, document.querySelector('[data-component="ModalConfirm"]')]).toEqual([false, null]);
});

it("keeps what is typed while a save runs, and the field itself", async () => {
  await open();
  await type("5");
  let answer = (): void => undefined;
  server.answers[SAVE] = new Answer(200, { ...SETTINGS, contentTranslationCharBudget: 5 }, new Promise((resolve) => { answer = resolve; }));
  await press(buttonOf("Save"));
  const field = budget();
  await type("6");
  answer();
  await settle();
  expect([budget() === field, budget().value]).toEqual([true, "6"]);
});
