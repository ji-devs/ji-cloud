import { afterEach, expect, it, vi } from "vitest";
import { hexToRgba8, rgba8ToHex } from "./colors";

afterEach(() => {
  document.body.innerHTML = "";
});

it("reads six and eight digits, and always writes eight upper-case ones", () => {
  expect(hexToRgba8("#0aFf10")).toEqual({ r: 10, g: 255, b: 16, a: 255 });
  expect(hexToRgba8("#0aff1080")).toEqual({ r: 10, g: 255, b: 16, a: 128 });
  expect(rgba8ToHex({ r: 10, g: 255, b: 0, a: 128 })).toBe("#0AFF0080");
});

it.each(["#12345", "#gg0000", "red", ""])("%j crashes", (text) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  expect(() => hexToRgba8(text)).toThrow();
});
