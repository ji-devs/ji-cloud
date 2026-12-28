import { render } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import type { Background, Image, ThemeId } from "../../../contract/index";
import { setLayer, deleteLayer } from "./actions";
import { Backgrounds, SingleBackground } from "./backgrounds";
import { backgroundsToRaw, createBackgrounds } from "./state";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

it("shows the theme's picture, or a colour or an image in its place", () => {
  const [background, setBackground] = createSignal<Background | null>(null);
  dispose = render(() => <SingleBackground background={background()} themeId="Chalkboard" />, document.body);
  flush();
  const root = document.querySelector('[data-component="SingleBackground"]');
  const layers = () => [...(root?.children ?? [])].map((element) => element.getAttribute("data-component") ?? element.tagName);
  expect(root?.querySelector("[data-path]")?.getAttribute("data-path")).toBe("theme/chalkboard/bg.jpg");
  expect(layers()).toEqual(["ImgUi"]);
  setBackground({ Color: { r: 255, g: 0, b: 0, a: 255 } });
  flush();
  expect(layers()).toEqual(["DIV"]);
  setBackground({ Color: { r: 255, g: 0, b: 0, a: 100 } });
  flush();
  expect(layers()).toEqual(["ImgUi", "DIV"]);
  setBackground({ Image: { id: "44444444-4444-4444-4444-444444444444", lib: "User", kind: "png" } });
  flush();
  expect(layers()).toEqual(["ImgJi"]);
  setBackground({ Color: null });
  flush();
  expect(layers()).toEqual(["ImgUi"]);
});

it("shows the overlay over the theme's picture or the teacher's background, and saves each change", () => {
  const saved: unknown[] = [];
  const [themeId, setThemeId] = createSignal<ThemeId>("Chalkboard");
  const red: Background = { Color: { r: 255, g: 0, b: 0, a: 255 } };
  const overlay: Background = { Image: { id: "44444444-4444-4444-4444-444444444444", lib: "User", kind: "png" } };
  const state = createBackgrounds({ layer_1: null, layer_2: overlay }, themeId, { onChange: (raw) => saved.push(raw) });
  dispose = render(() => <Backgrounds state={state} />, document.body);
  flush();
  const root = document.querySelector('[data-testid="board.background"]');
  const layers = () => [...(root?.children ?? [])].map((element) => element.getAttribute("data-component") ?? element.tagName);
  expect(layers()).toEqual(["ImgUi", "ImgJi"]);
  setLayer(state, "One", red);
  flush();
  expect(layers()).toEqual(["DIV", "ImgJi"]);
  deleteLayer(state, "Two");
  flush();
  expect(layers()).toEqual(["DIV"]);
  deleteLayer(state, "One");
  setThemeId("Blank");
  flush();
  expect(layers()).toEqual(["ImgUi"]);
  expect(root?.querySelector("[data-path]")?.getAttribute("data-path")).toBe("theme/blank/bg.jpg");
  expect(saved).toEqual([{ layer_1: red, layer_2: overlay }, { layer_1: red, layer_2: null }, { layer_1: null, layer_2: null }]);
});

it("saves an old picture without a kind as a PNG", () => {
  const old = { id: "44444444-4444-4444-4444-444444444444", lib: "User" } as Image;
  const image = { Image: { ...old, kind: "png" } };
  const state = createBackgrounds({ layer_1: { Image: old }, layer_2: { Image: old } }, () => "Blank", {});
  expect(backgroundsToRaw(state)).toEqual({ layer_1: image, layer_2: image });
});
