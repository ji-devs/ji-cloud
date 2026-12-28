import { expect, it, vi } from "vitest";
import { EMPTY_HEADER_CONFIG, headerTip, loadHeaderConfig, parseHeaderConfig } from "./header-tips";

const FILE = {
  title: "Create",
  steps: [
    { default: { title: "Step", body: "One" }, tabs: { text: { title: "Text", body: "Tab" }, image: { title: "", body: "No title" } } },
    { tabs: { audio: { title: "Audio", body: "Tab" } } },
  ],
};
const CONFIG = parseHeaderConfig(JSON.stringify(FILE));

it("takes the open tab's tip, else the step's default", () => {
  expect(headerTip(CONFIG, 1, undefined)?.body).toBe("One");
  expect(headerTip(CONFIG, 1, "text")?.body).toBe("Tab");
  expect(headerTip(CONFIG, 1, "dual-list")?.body).toBe("Tab");
  expect(headerTip(CONFIG, 1, "audio")?.body).toBe("One");
  expect(headerTip(CONFIG, 1, "image")).toBeUndefined();
  expect(headerTip(CONFIG, 2, undefined)).toBeUndefined();
  expect(headerTip(CONFIG, 2, "audio")?.body).toBe("Tab");
  expect(headerTip(CONFIG, 5, undefined)).toBeUndefined();
});

it.each([
  "<html>",
  "[]",
  JSON.stringify({ steps: [] }),
  JSON.stringify({ title: "x" }),
  JSON.stringify({ title: "x", steps: [{ default: { title: "x" } }] }),
  JSON.stringify({ title: "x", steps: [{ tabs: null }] }),
  JSON.stringify({ title: "x", steps: [{ tabs: { text: { title: 1, body: "" } } }] }),
])("reads nothing from %s", (text) => {
  expect(parseHeaderConfig(text)).toBe(EMPTY_HEADER_CONFIG);
});

it("a step without tabs, or with a null default, is fine", () => {
  expect(parseHeaderConfig(JSON.stringify({ title: "x", steps: [{ default: null }, {}] })).steps).toHaveLength(2);
});

it("loads the file of the kind, and nothing when the request fails", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(FILE))).mockRejectedValueOnce(new TypeError("offline"));
  vi.stubGlobal("fetch", fetch);
  const { signal } = new AbortController();
  expect((await loadHeaderConfig("CardQuiz", signal)).title).toBe("Create");
  expect(String(fetch.mock.calls[0]?.[0])).toMatch(/\/module\/_header\/tips\/card-quiz\.json$/);
  expect(await loadHeaderConfig("CardQuiz", signal)).toBe(EMPTY_HEADER_CONFIG);
});
