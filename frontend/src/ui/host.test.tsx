import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { onCapture } from "../lib/listen";
import { hostAttrs, type HostProps } from "./host";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function Sample(props: { host?: HostProps; color?: string }) {
  const root = hostAttrs("Sample", "own", () => props.host);
  return (
    <span {...root} data-color={props.color}>
      <button type="button">b</button>
    </span>
  );
}

function mount(view: Parameters<typeof render>[0]): HTMLElement {
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(view, container);
  flush();
  const root = container.firstElementChild;
  if (!(root instanceof HTMLElement)) throw new Error("no root");
  return root;
}

it("merges the class, names the component and keeps the element's own attributes", () => {
  const root = mount(() => <Sample color="red" host={{ class: "menu", id: "x", "data-slot": "close" }} />);
  expect(root.className).toBe("own menu");
  expect(root.dataset).toMatchObject({ component: "Sample", slot: "close", color: "red" });
  expect(root.id).toBe("x");
});

it("works without a host prop", () => {
  expect(mount(() => <Sample />).className).toBe("own");
});

it("follows reactive class, style and attributes; the ref runs once and a listener is attached once", () => {
  const [on, setOn] = createSignal(false);
  const ref = vi.fn();
  const click = vi.fn();
  const root = mount(() => (
    <Sample host={{ ref, class: on() ? "on" : "off", title: on() ? "yes" : undefined, style: { width: on() ? "2px" : "1px" }, onClick: () => click(on()) }} />
  ));
  setOn(true);
  flush();
  expect(root.className).toBe("own on");
  expect(root.title).toBe("yes");
  expect(root.style.width).toBe("2px");
  expect(ref).toHaveBeenCalledTimes(1);
  root.querySelector("button")?.click();
  expect(click.mock.calls).toEqual([[true]]);
});

it("registers a host.ref array in its order, then the component's own listeners, once each", () => {
  const log: string[] = [];
  function Button(props: { host?: HostProps; color: string }) {
    const root = hostAttrs("Button", "own", () => props.host);
    return (
      <span {...root} ref={[onCapture("click", (event) => { log.push("own capture"); event.stopPropagation(); })]} data-color={props.color}>
        <button type="button" onClick={() => log.push("inner")}>b</button>
      </span>
    );
  }
  const [color, setColor] = createSignal("red");
  const root = mount(() => (
    <Button
      color={color()}
      host={{ title: color(), ref: [onCapture("click", () => log.push("first")), onCapture("click", () => log.push("second"))], onClick: () => log.push("bubble") }}
    />
  ));
  setColor("blue");
  flush();
  root.querySelector("button")?.click();
  // The component's own stopPropagation keeps the click from what is inside and from bubbling, not from its own root.
  expect(log).toEqual(["first", "second", "own capture"]);
});
