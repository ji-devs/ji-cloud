import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ImageGenerationSettingsResponse } from "../../../contract/index";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { Answer, buttonOf, cleanUp, press, settle, startServer, takeSent, toastTexts, type FakeServer } from "../users/testing";
import { ImageGenerationPage } from "./image-generation";

const LOAD = "GET /v1/admin/image-generation-settings";
const SAVE = "PATCH /v1/admin/image-generation-settings";
const SETTINGS: ImageGenerationSettingsResponse = { model: "Pro", maxPerDay: 25, recentCount: 1234, recentCostMicroUsd: 172_760_000 };

let server: FakeServer;
const texts = (): string => document.body.textContent.replace(/\s+/g, " ");
const radios = (): HTMLInputElement[] => [...document.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
const limitField = (): HTMLInputElement => get('input[inputmode="numeric"]', HTMLInputElement);
async function typeLimit(text: string): Promise<void> {
  limitField().value = text;
  limitField().dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
}
const figures = (): (string | null)[] => [...document.querySelectorAll("dd")].map((value) => value.textContent);
const alerts = (): (string | null)[] => [...document.querySelectorAll('[role="alert"]')].map((alert) => alert.textContent);

beforeEach(() => {
  stubBrowser();
  server = startServer();
  server.answers[LOAD] = SETTINGS;
});
afterEach(() => {
  cleanUp();
  vi.unstubAllGlobals();
});

it("shows the models with their prices, the saved one chosen, and what was used", async () => {
  mount(() => <ImageGenerationPage />);
  expect(texts()).toContain("Loading…");
  await settle();
  expect(server.sent).toEqual([LOAD]);
  expect(texts()).not.toContain("Loading…");
  expect(radios().map((radio) => radio.closest("label")?.textContent)).toEqual([
    "Fast (V4.1 Flash)Quickest and cheapest, with less detail. About $0.03 each time.",
    "Standard (V4.1)Good quality at the size Jigzi shows images. About $0.14 each time.",
    "Pro (V4.1 Pro)The most detail, at twice the size Jigzi needs. About $0.84 each time.",
  ]);
  expect(radios().map(({ checked }) => checked)).toEqual([false, false, true]);
  expect(figures()).toEqual(["1,234", "$172.76"]);
});

it("saves the chosen model once, and shows the figures of the answer", async () => {
  mount(() => <ImageGenerationPage />);
  await settle();
  takeSent(server);
  await press(radios()[0]);
  let answer: () => void = () => undefined;
  server.answers[SAVE] = new Answer(200, { ...SETTINGS, model: "Fast", recentCount: 1235 }, new Promise<void>((resolve) => (answer = resolve)));
  await press(buttonOf("Save"));
  expect(buttonOf("Saving…").hasAttribute("disabled")).toBe(true);
  answer();
  await settle();
  expect(server.sent).toEqual([`${SAVE} {"model":"Fast","maxPerDay":25}`]);
  expect([toastTexts().at(-1), figures()[0], radios()[0]?.checked]).toEqual(["Settings saved", "1,235", true]);
  expect(buttonOf("Save").hasAttribute("disabled")).toBe(false);
});

it("sets the daily limit, and takes it away with an empty field", async () => {
  mount(() => <ImageGenerationPage />);
  await settle();
  takeSent(server);
  expect([limitField().value, limitField().placeholder]).toEqual(["25", "No limit"]);
  expect(texts()).toContain("Each time makes 4 images, so 25 times is 100 images.");
  await typeLimit("1,000");
  server.answers[SAVE] = { ...SETTINGS, maxPerDay: 1000 };
  await press(buttonOf("Save"));
  expect(limitField().value).toBe("1000");
  await typeLimit("");
  server.answers[SAVE] = { ...SETTINGS, maxPerDay: null };
  await press(buttonOf("Save"));
  expect(limitField().value).toBe("");
  expect(server.sent).toEqual([`${SAVE} {"model":"Pro","maxPerDay":1000}`, `${SAVE} {"model":"Pro","maxPerDay":null}`]);
});

it.each(["many", "-1", "2.5", "10001"])("saves no limit that can't be: %s", async (text) => {
  mount(() => <ImageGenerationPage />);
  await settle();
  await typeLimit(text);
  expect(texts()).toContain("Use a whole number, up to 10,000.");
  expect(buttonOf("Save").hasAttribute("disabled")).toBe(true);
});

it.each([["a refusal", new Answer(500, {})], ["an answer without the settings", {}]])("says why the settings did not load, and no longer that they load: %s", async (_, answer) => {
  server.answers[LOAD] = answer;
  mount(() => <ImageGenerationPage />);
  await settle();
  expect(alerts()).toEqual([expect.stringContaining("Couldn't load the settings: ")]);
  expect(texts()).not.toContain("Loading…");
});

it("keeps the choice after a failed save, and can save again", async () => {
  mount(() => <ImageGenerationPage />);
  await settle();
  await press(radios()[1]);
  server.answers[SAVE] = new Answer(500, {});
  await press(buttonOf("Save"));
  expect(alerts()).toEqual([expect.stringContaining("Couldn't save the settings: ")]);
  expect(radios()[1]?.checked).toBe(true);
  server.answers[SAVE] = { ...SETTINGS, model: "Standard" };
  await press(buttonOf("Save"));
  expect(alerts()).toEqual([]);
});
