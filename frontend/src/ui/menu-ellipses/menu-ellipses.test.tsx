import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { click, component, get, mount, mouseDown, unmountAll } from "../overlay/testing";
import { MenuEllipses, type MenuEllipsesHandle } from "./menu-ellipses";
import styles from "./menu-ellipses.module.css";

afterEach(unmountAll);

function start(): { state: () => boolean[]; hover: (type: "mouseenter" | "mouseleave") => void; menu: MenuEllipsesHandle } {
  let menu: MenuEllipsesHandle | undefined;
  mount(() => <MenuEllipses handle={(api) => { menu = api; }} content={<b>row</b>} menuContent={<ul data-slot="menu-content"><li>Rename</li></ul>} />);
  if (menu === undefined) throw new Error("no handle");
  const isVisible = (element: Element): boolean => element.classList.contains(styles["visible"] ?? "missing");
  return {
    /** Whether the button shows, and the menu. */
    state: () => [isVisible(component("ButtonEllipses")), isVisible(get(`.${styles["menuContainer"] ?? ""}`, HTMLElement))],
    hover: (type) => {
      get("main", HTMLElement).dispatchEvent(new MouseEvent(type));
      flush();
    },
    menu,
  };
}

it("the button shows below the pointer, and stays while its menu is open", () => {
  const { state, hover } = start();
  expect(state()).toEqual([false, false]);
  hover("mouseenter");
  expect(state()).toEqual([true, false]);
  hover("mouseleave");
  expect(state()).toEqual([false, false]);
  hover("mouseenter");
  click(component("ButtonEllipses"));
  hover("mouseleave");
  expect(state()).toEqual([true, true]);
});

it("a press inside keeps the menu, one elsewhere closes it and hides the button", () => {
  const { state, hover } = start();
  hover("mouseenter");
  click(component("ButtonEllipses"));
  mouseDown(get("li", HTMLElement));
  expect(state()).toEqual([true, true]);
  mouseDown(document.body);
  expect(state()).toEqual([false, false]);
});

it("a full click on the button of an open menu closes it, and so do Escape and the caller", () => {
  const { state, hover, menu } = start();
  const press = (): void => {
    mouseDown(component("ButtonEllipses"));
    click(component("ButtonEllipses"));
  };
  hover("mouseenter");
  press();
  expect(state()[1]).toBe(true);
  press();
  expect(state()[1]).toBe(false);
  press();
  document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  flush();
  expect(state()[1]).toBe(false);
  press();
  menu.setVisible(false);
  flush();
  expect(state()[1]).toBe(false);
});
