import { render, type JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { ImgJi } from "./img-ji";
import { ImgModuleScreenshot } from "../img-module-screenshot/img-module-screenshot";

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

it("shows the missing-image text or the fallback, and tries again when the id is set again", () => {
  const [id, setId] = createSignal({ value: "one" });
  const [fallback, setFallback] = createSignal(false);
  const onImageError = vi.fn();
  const container = mount(() => <ImgJi id={id().value} onImageError={onImageError} fallback={fallback() ? <i>none</i> : undefined} />);
  get("img", HTMLImageElement).dispatchEvent(new Event("error"));
  flush();
  expect(container.textContent.trim()).toBe("[MISSING IMAGE]");
  expect(onImageError).toHaveBeenCalledTimes(1);
  setFallback(true);
  flush();
  expect(container.textContent.trim()).toBe("none");
  setId({ value: "one" });
  flush();
  expect(get("img", HTMLImageElement).src).toMatch(/media\/global\/one\/resized\.png$/);
});

it("requests a module's screenshot again for the same id only with cacheBust, also in place of a shown placeholder", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(1);
  const [module, setModule] = createSignal({ id: "m" });
  const [cacheBust, setCacheBust] = createSignal(false);
  mount(() => <ImgModuleScreenshot jigId="j" moduleId={module().id} cacheBust={cacheBust()} />);
  const url = (): string => get("img", HTMLImageElement).src;
  setModule({ id: "m" });
  flush();
  expect(url()).toMatch(/thumb\.jpg$/);
  setCacheBust(true);
  flush();
  expect(url()).toMatch(/thumb\.jpg\?cb=1$/);
  now.mockReturnValue(2);
  setModule({ id: "m" });
  flush();
  expect(url()).toMatch(/\?cb=2$/);
  get("img", HTMLImageElement).dispatchEvent(new Event("error"));
  flush();
  expect(url()).toMatch(/thumb-placeholder\.svg$/);
  now.mockReturnValue(3);
  setModule({ id: "m" });
  flush();
  expect(url()).toMatch(/j\/m\/thumb\.jpg\?cb=3$/);
  setModule({ id: "n" });
  flush();
  expect(url()).toMatch(/j\/n\/thumb\.jpg\?cb=3$/);
});

it("busts the cache on every request", () => {
  vi.spyOn(Date, "now").mockReturnValue(5);
  mount(() => <ImgJi id="one" cacheBust />);
  expect(get("img", HTMLImageElement).src).toMatch(/\?cb=5$/);
});

it("shows a module's screenshot, or the placeholder of the asset or the module", () => {
  const [moduleId, setModuleId] = createSignal("");
  const onImageError = vi.fn();
  mount(() => <ImgModuleScreenshot jigId="j" moduleId={moduleId()} moduleKind="memory" onImageError={onImageError} />);
  expect(get("img", HTMLImageElement).src).toMatch(/ui\/module\/_common\/thumb-placeholder\.svg$/);
  setModuleId("m");
  flush();
  expect(get("img", HTMLImageElement).src).toMatch(/screenshot\/j\/m\/thumb\.jpg$/);
  get("img", HTMLImageElement).dispatchEvent(new Event("error"));
  flush();
  expect(get("img", HTMLImageElement).src).toMatch(/thumb-placeholder\.svg$/);
  // The placeholder failing too is reported as well (the img-ui event is composed).
  get("img", HTMLImageElement).dispatchEvent(new Event("error"));
  expect(onImageError).toHaveBeenCalledTimes(2);
});
