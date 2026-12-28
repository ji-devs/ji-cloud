import { createSignal, flush, Show } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { OverlayContainer } from "../overlay-container/overlay-container";
import { OverlayHandle } from "./overlay-handle";
import { click, component, get, mount, unmountAll } from "./testing";

afterEach(unmountAll);

it("shows the handles' children in the page's container in the order they were mounted, and removes them", () => {
  const [first, setFirst] = createSignal(true);
  const [text, setText] = createSignal("b");
  const { container } = mount(() => (
    <div>
      <main>
        <Show when={first()}>
          <OverlayHandle><i>a</i></OverlayHandle>
        </Show>
        <OverlayHandle><i>{text()}</i></OverlayHandle>
      </main>
      <OverlayContainer />
    </div>
  ));
  expect(get("main", HTMLElement, container).textContent).toBe("");
  expect(component("OverlayContainer").textContent).toBe("ab");
  setText("c");
  setFirst(false);
  flush();
  expect(component("OverlayContainer").textContent).toBe("c");
  setFirst(true);
  flush();
  expect(component("OverlayContainer").textContent).toBe("ca");
});

it("is a shadow host with a slot, which keeps Tab out of the page behind a dialog after a menu line is removed", () => {
  mount(() => <><OverlayHandle><button>x</button></OverlayHandle><OverlayContainer /></>);
  const slot = component("OverlayContainer").shadowRoot?.querySelector("slot");
  expect(slot?.assignedElements()).toEqual([get("button", HTMLButtonElement)]);
});

it("keeps an overlay's clicks away from the component that opened it", () => {
  const onClick = vi.fn();
  mount(() => (
    <>
      <div onClick={onClick}><OverlayHandle><button>x</button></OverlayHandle></div>
      <OverlayContainer />
    </>
  ));
  click(get("button", HTMLButtonElement));
  expect(onClick).not.toHaveBeenCalled();
});

it("drops the children without a container, and shows them twice with two", () => {
  mount(() => <OverlayHandle><i>a</i></OverlayHandle>);
  expect(document.querySelector("i")).toBeNull();
  mount(() => <><OverlayContainer /><OverlayContainer /></>);
  expect(document.querySelectorAll("i")).toHaveLength(2);
});

it("moves a reparented layer into the body when the page has no #overlay", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const { dispose } = mount(() => <OverlayContainer reparent>x</OverlayContainer>);
  expect(component("OverlayContainer").parentElement).toBe(document.body);
  expect(warn).toHaveBeenCalledWith("couldn't find #overlay! using document.body");
  dispose();
  expect(document.querySelector('[data-component="OverlayContainer"]')).toBeNull();
  warn.mockRestore();
});
