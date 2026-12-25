import { expect, it, vi } from "vitest";
import { writeText } from "./clipboard";

it("writes to the clipboard", () => {
  const write = vi.fn(() => Promise.resolve());
  vi.stubGlobal("navigator", { clipboard: { writeText: write } });
  writeText("https://jig.example");
  expect(write.mock.calls).toEqual([["https://jig.example"]]);
});
