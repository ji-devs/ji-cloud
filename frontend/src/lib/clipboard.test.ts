import { expect, it, vi } from "vitest";
import { writeText } from "./clipboard";

it("writes to the clipboard and tells whether the browser allowed it", async () => {
  const write = vi.fn(() => Promise.resolve());
  vi.stubGlobal("navigator", { clipboard: { writeText: write } });
  expect(await writeText("https://jig.example")).toBe(true);
  expect(write.mock.calls).toEqual([["https://jig.example"]]);
  write.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
  expect(await writeText("a")).toBe(false);
  vi.stubGlobal("navigator", {});
  expect(await writeText("a")).toBe(false);
});
