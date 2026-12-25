import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mount, unmountAll } from "../../../../ui/overlay/testing";
import { stubBoard } from "../components/testing";
import { Gallery } from "./gallery";

const mock = vi.hoisted(() => ({ search: "" }));
vi.mock(import("../../../../lib/routes"), async (original) => ({ ...(await original()), getParam: (name: string) => new URLSearchParams(mock.search).get(name) }));

beforeEach(() => void stubBoard());
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

it.each([
  ["", ["English (upper case)", "English (lower case)", "Hebrew (print)", "Hebrew (cursive)", "Numbers", "Shapes"], 124],
  ["set=hebrew_print", ["Hebrew (print)"], 27],
  ["set=nothing", [], 0],
])("with ?%s it shows the sets %j", (search, sets, glyphs) => {
  mock.search = search;
  const { container } = mount(() => <Gallery />);
  expect([...container.querySelectorAll("h2")].map(({ textContent }) => textContent)).toEqual(sets);
  expect(container.querySelectorAll("figure")).toHaveLength(glyphs);
  if (glyphs === 27) {
    expect(container.querySelector("[dir]")?.getAttribute("dir")).toBe("rtl");
    expect(container.querySelector("figure svg")?.getAttribute("aria-label")).toBe("Hebrew (print) א");
  }
});
