import { createSignal, flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { onCapture } from "../../lib/listen";
import { click, component, get, mount, unmountAll } from "../overlay/testing";
import { BoxOutline } from "./box-outline";

afterEach(unmountAll);

it("follows the bounds and marks the hover", () => {
  const [bounds, setBounds] = createSignal({ x: 1, y: 2, width: 3, height: 4 });
  const onClick = vi.fn();
  mount(() => <BoxOutline bounds={bounds()} topRightHoverOnly clickArea={{ ref: onCapture("click", onClick) }} topRight={{ children: <b>x</b> }} />);
  const root = component("BoxOutline");
  expect(root.style).toMatchObject({ left: "1px", top: "2px", width: "3px", height: "4px" });
  setBounds({ x: 5, y: 2, width: 3, height: 4 });
  root.dispatchEvent(new MouseEvent("mouseenter"));
  flush();
  expect(root.style.left).toBe("5px");
  expect(root.hasAttribute("data-hover")).toBe(true);
  root.dispatchEvent(new MouseEvent("mouseleave"));
  flush();
  expect(root.hasAttribute("data-hover")).toBe(false);
  click(get('[data-slot="click-area"]', HTMLElement));
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(get('[data-slot="top-right"]', HTMLElement).textContent).toBe("x");
  expect(document.querySelector('[data-slot="top-left"]')).toBeNull();
});
