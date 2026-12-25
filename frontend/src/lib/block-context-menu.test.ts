import { expect, it } from "vitest";
import { blockContextMenuGlobally } from "./block-context-menu";

it("prevents the context menu anywhere in the page", () => {
  blockContextMenuGlobally();
  const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
  document.body.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});
