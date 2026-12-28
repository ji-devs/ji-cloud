import { render, type JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { ImgUi } from "./img-ui";
import { sameOrigin } from "./same-origin";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(view: () => JSX.Element): HTMLElement {
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(view, container);
  flush();
  return container;
}
function get<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`no ${selector}`);
  return element;
}

const src = (): string => get("img", HTMLImageElement).src.replace(/^.*\/ui\//, "");

it("shows the hover image only while the pointer is over it and only when it has one", () => {
  const [hoverPath, setHoverPath] = createSignal<string | null>("b.svg");
  mount(() => <ImgUi path="a.svg" hoverPath={hoverPath()} />);
  const root = get('[data-component="ImgUi"]', HTMLElement);
  expect(root.dataset["path"]).toBe("a.svg");
  root.dispatchEvent(new Event("pointerenter"));
  flush();
  expect(src()).toBe("b.svg");
  setHoverPath(null);
  flush();
  expect(src()).toBe("a.svg");
});

it("falls back on an error, reports it, and tries a new path afresh", () => {
  const onImageError = vi.fn();
  const [path, setPath] = createSignal("a.svg");
  mount(() => <ImgUi path={path()} fallbackPath="f.svg" onImageError={onImageError} />);
  get("img", HTMLImageElement).dispatchEvent(new Event("error"));
  flush();
  expect(src()).toBe("f.svg");
  expect(onImageError).toHaveBeenCalledTimes(1);
  setPath("b.svg");
  flush();
  expect(src()).toBe("b.svg");
});

it.each([
  ["with a fallback", "f.svg", 2, "f.svg"],
  ["without one", undefined, 1, "a.svg"],
])("reports every error %s, and asks for nothing after the fallback", (_name, fallbackPath, errors, expected) => {
  const onImageError = vi.fn();
  mount(() => <ImgUi path="a.svg" fallbackPath={fallbackPath} onImageError={onImageError} />);
  for (let i = 0; i < errors; i++) {
    get("img", HTMLImageElement).dispatchEvent(new Event("error"));
    flush();
  }
  expect(onImageError).toHaveBeenCalledTimes(errors);
  expect(src()).toBe(expected);
});

it("a broken hover image leaves the fallback for good", () => {
  mount(() => <ImgUi path="a.svg" hoverPath="h.svg" fallbackPath="f.svg" />);
  const root = get('[data-component="ImgUi"]', HTMLElement);
  root.dispatchEvent(new Event("pointerenter"));
  flush();
  expect(src()).toBe("h.svg");
  get("img", HTMLImageElement).dispatchEvent(new Event("error"));
  flush();
  expect(src()).toBe("f.svg");
  // Legacy behavior: the path itself is never tried again (elements/src/core/images/ui.ts:46-52, PB-Q-base-43).
  root.dispatchEvent(new Event("pointerleave"));
  flush();
  expect(src()).toBe("f.svg");
});

it("a broken hover image without a fallback goes with the pointer, and its error stays on the element", () => {
  const onImageError = vi.fn();
  const onParentError = vi.fn();
  const container = mount(() => <ImgUi path="a.svg" hoverPath="h.svg" onImageError={onImageError} />);
  container.addEventListener("image-error", onParentError);
  container.addEventListener("error", onParentError);
  const root = get('[data-component="ImgUi"]', HTMLElement);
  root.dispatchEvent(new Event("pointerenter"));
  flush();
  get("img", HTMLImageElement).dispatchEvent(new Event("error"));
  flush();
  expect(src()).toBe("h.svg");
  root.dispatchEvent(new Event("pointerleave"));
  flush();
  expect(src()).toBe("a.svg");
  expect(onImageError).toHaveBeenCalledTimes(1);
  expect(onParentError).not.toHaveBeenCalled();
});

it("loads cross-origin images with CORS and writes draggable as a word", () => {
  mount(() => <ImgUi path="a.svg" draggable={false} />);
  const image = get("img", HTMLImageElement);
  expect(image.getAttribute("crossorigin")).toBe("anonymous");
  expect(image.getAttribute("draggable")).toBe("false");
  expect(sameOrigin("/a.png")).toBe(true);
  expect(sameOrigin(`${window.location.origin}/a.png`)).toBe(true);
  expect(sameOrigin("https://other.example/a.png")).toBe(false);
});
