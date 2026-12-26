import { afterEach, expect, it } from "vitest";
import { blockContextMenuGlobally } from "./block-context-menu";

afterEach(() => document.documentElement.removeAttribute("style"));

it("leaves the texts of an activity alone on a long press", () => {
  const { style } = document.documentElement;
  blockContextMenuGlobally({ selectText: true });
  expect(style.getPropertyValue("user-select")).toBe("");
  blockContextMenuGlobally({ selectText: false });
  expect(style.getPropertyValue("user-select")).toBe("none");
});

it("prevents the context menu anywhere in the page", () => {
  blockContextMenuGlobally({ selectText: true });
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
  document.body.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});
