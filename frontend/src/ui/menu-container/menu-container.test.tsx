// Pins the panel of a draggable menu: the handle that can be dragged and the lines.
import { afterEach, expect, it } from "vitest";
import { component, get, mount, unmountAll } from "../overlay/testing";
import { MenuContainer } from "./menu-container";

afterEach(unmountAll);

it("shows the handle and the lines", () => {
  mount(() => (
    <MenuContainer host={{ "data-testid": "m" }}>
      <p>line</p>
    </MenuContainer>
  ));
  const root = component("MenuContainer");
  expect(root.dataset["testid"]).toBe("m");
  expect(get("[tabindex='0']", HTMLElement, root).textContent.trim()).toBe("Drag");
  expect(get("p", HTMLElement, root).textContent).toBe("line");
});
