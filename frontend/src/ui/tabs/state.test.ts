import { expect, it } from "vitest";
import { menuTabKindToString } from "./state";

it("shows a dual list as text and every other kind as itself", () => {
  expect(menuTabKindToString("dual-list")).toBe("text");
  expect(menuTabKindToString("background-image")).toBe("background-image");
});
