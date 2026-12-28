import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AdminLimit, LimitName } from "../../../contract/index";
import { get, mount, stubBrowser } from "../../../ui/overlay/testing";
import { Answer, buttonOf, cleanUp, press, settle, startServer, takeSent, toastTexts, type FakeServer } from "../users/testing";
import { hasUnsaved } from "../unsaved";
import { LimitsPage } from "./limits";
import { STR_GROUPS, STR_LIMITS } from "./names";

const LOAD = "GET /v1/admin/limits";
const SAVE = "PATCH /v1/admin/limits";
const PICTURES: AdminLimit = { name: "pictureMb", value: 30, default: 30, lowest: 1, highest: 30, canBeUnlimited: false };
const UPLOADS: AdminLimit = { name: "packageUploadsPerDay", value: null, default: null, lowest: 0, highest: 100_000, canBeUnlimited: true };
const CHECKED: AdminLimit = { name: "sayItTotalPerHour", value: 20_000, default: 20_000, lowest: 0, highest: 50_000, canBeUnlimited: false };

let server: FakeServer;
beforeEach(async () => {
  stubBrowser();
  server = startServer();
  server.answers[LOAD] = { limits: [UPLOADS, PICTURES, { ...PICTURES, name: "aNewerOne" }, CHECKED] };
  mount(() => <LimitsPage />);
  await settle();
  takeSent(server);
});
afterEach(() => {
  cleanUp();
  vi.unstubAllGlobals();
});

const field = (name: LimitName): HTMLInputElement => get(`input[aria-label^="${STR_LIMITS[name].name},"]`, HTMLInputElement);
const rowOf = (name: LimitName): string => field(name).closest("li")?.textContent ?? "";
const bar = (): HTMLElement | null => document.querySelector('[data-testid="limits.save"]');
async function type(name: LimitName, text: string): Promise<void> {
  field(name).value = text;
  field(name).dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
}

it("has every limit in one group", () => {
  expect(STR_GROUPS.flatMap(({ limits }) => limits).toSorted()).toEqual(Object.keys(STR_LIMITS).toSorted());
});

it("shows the limits that the API has, by group, with what each can be", () => {
  expect([...document.querySelectorAll("h2")].map(({ textContent }) => textContent)).toEqual(["File sizes", "Custom Activities", "Word Puzzles and Say It"]);
  expect(document.querySelectorAll("li")).toHaveLength(3);
  expect([field("pictureMb").value, field("packageUploadsPerDay").value, field("sayItTotalPerHour").value]).toEqual(["30", "", "20,000"]);
  expect(rowOf("pictureMb")).toBe("Largest pictureMB1 to 30 · Default: 30");
  expect(field("packageUploadsPerDay").placeholder).toBe("No limit");
  expect(rowOf("packageUploadsPerDay")).toContain("0 to 100,000 · Default: no limit");
  expect(bar()).toBeNull();
});

it("saves only what was changed", async () => {
  await type("pictureMb", "20");
  await type("sayItTotalPerHour", "20000");
  expect(bar()?.textContent).toContain("1 change");
  await type("packageUploadsPerDay", "1,000");
  expect(bar()?.textContent).toContain("2 changes");
  let done = (): void => undefined;
  const answer = { limits: [{ ...UPLOADS, value: 1000 }, { ...PICTURES, value: 20 }, CHECKED] };
  server.answers[SAVE] = new Answer(200, answer, new Promise((resolve) => (done = resolve)));
  await press(buttonOf("Save"));
  expect(server.sent).toEqual([`${SAVE} {"limits":[{"name":"packageUploadsPerDay","value":1000},{"name":"pictureMb","value":20}]}`]);
  expect(buttonOf("Saving…").hasAttribute("disabled")).toBe(true);
  // What is typed meanwhile stays, and can be saved next.
  await type("pictureMb", "25");
  done();
  await settle();
  expect(toastTexts().at(-1)).toBe("Limits saved");
  expect([field("packageUploadsPerDay").value, field("pictureMb").value]).toEqual(["1,000", "25"]);
  expect(bar()?.textContent).toContain("1 change");
});

it("an empty field takes a limit away, where that is possible", async () => {
  cleanUp();
  server.answers[LOAD] = { limits: [{ ...UPLOADS, value: 10 }, PICTURES] };
  mount(() => <LimitsPage />);
  await settle();
  takeSent(server);
  await type("packageUploadsPerDay", " ");
  server.answers[SAVE] = { limits: [UPLOADS, PICTURES] };
  await press(buttonOf("Save"));
  expect(server.sent).toEqual([`${SAVE} {"limits":[{"name":"packageUploadsPerDay","value":null}]}`]);
  expect(bar()).toBeNull();
});

it.each([
  ["pictureMb", "31", "Use a whole number from 1 to 30."],
  ["pictureMb", "0", "Use a whole number from 1 to 30."],
  ["pictureMb", "", "Use a whole number from 1 to 30."],
  ["pictureMb", "2.5", "Use a whole number from 1 to 30."],
  ["pictureMb", "-1", "Use a whole number from 1 to 30."],
  ["packageUploadsPerDay", "many", "Use a whole number from 0 to 100,000. Leave it empty for no limit."],
] as const)("says what %s can be instead of “%s”, and saves nothing until it is", async (name, text, problem) => {
  await type(name, text);
  expect(rowOf(name)).toContain(problem);
  expect(field(name).getAttribute("aria-invalid")).toBe("true");
  expect(bar()?.textContent).toContain(`Check “${STR_LIMITS[name].name}”`);
  expect(buttonOf("Save").hasAttribute("disabled")).toBe(true);
  await press(buttonOf("Undo"));
  expect(rowOf(name)).not.toContain(problem);
  expect(bar()).toBeNull();
});

it("leads to the first number that is wrong", async () => {
  await type("sayItTotalPerHour", "x");
  await type("packageUploadsPerDay", "x");
  await press(buttonOf(`Check “${STR_LIMITS.packageUploadsPerDay.name}” and 1 more`));
  expect(document.activeElement).toBe(field("packageUploadsPerDay"));
});

it("has something unsaved from the first change until it is saved or undone", async () => {
  expect(hasUnsaved()).toBe(false);
  await type("pictureMb", "20");
  expect(hasUnsaved()).toBe(true);
  await press(buttonOf("Undo"));
  expect(hasUnsaved()).toBe(false);
  await type("pictureMb", "20");
  server.answers[SAVE] = { limits: [UPLOADS, { ...PICTURES, value: 20 }] };
  await press(buttonOf("Save"));
  expect(hasUnsaved()).toBe(false);
});

it("keeps what was typed when it could not be saved", async () => {
  await type("pictureMb", "20");
  server.answers[SAVE] = new Answer(500, {});
  await press(buttonOf("Save"));
  expect(bar()?.textContent).toContain("Couldn't save the limits: ");
  expect([field("pictureMb").value, buttonOf("Save").hasAttribute("disabled")]).toEqual(["20", false]);
});

it("says why they did not load", async () => {
  cleanUp();
  server.answers[LOAD] = {};
  mount(() => <LimitsPage />);
  expect(document.body.textContent).toContain("Loading…");
  await settle();
  expect(document.body.textContent).toContain("Couldn't load the limits: ");
});
