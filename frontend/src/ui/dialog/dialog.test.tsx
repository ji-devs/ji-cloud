import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OverlayContainer } from "../overlay-container/overlay-container";
import { click, component, get, mount, stubBrowser, unmountAll } from "../overlay/testing";
import { Dialog } from "./dialog";

beforeEach(() => {
  stubBrowser();
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});
afterEach(unmountAll);

it("shows in the page's overlay layer and closes only on a click on the backdrop itself", () => {
  const onClose = vi.fn();
  mount(() => <><Dialog onClose={onClose}><b>x</b></Dialog><OverlayContainer /></>);
  expect(component("OverlayContainer").contains(get("b", HTMLElement))).toBe(true);
  click(get("b", HTMLElement));
  expect(onClose).not.toHaveBeenCalled();
  click(component("DialogBackdrop"));
  expect(onClose).toHaveBeenCalledTimes(1);
});
