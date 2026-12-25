import { expect, it } from "vitest";
import { typedText } from "./typed-text";

it("keeps whole letters and emoji, and replaces halves of them", () => {
  expect(typedText({ value: "cat🐱 שלום" })).toBe("cat🐱 שלום");
  expect(typedText({ value: "cat\ud83d" })).toBe("cat\ufffd");
  expect(typedText({ value: "\udc31🐱\ud83d" })).toBe("\ufffd🐱\ufffd");
});
