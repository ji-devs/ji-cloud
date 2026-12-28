import { expect, it } from "vitest";
import { iconGlyphs, loadFontAwesome } from "./fa-icon";

it("gives the glyph of an icon as a CSS string", () => {
  expect(iconGlyphs("fa-solid fa-check")).toEqual({ "--glyph": '"\uf00c"' });
});

it("gives a duotone icon its two layers", () => {
  expect(iconGlyphs("fa-duotone fa-check")).toEqual({ "--glyph": '"\uf00c\ufe01"', "--glyph-secondary": '"\uf00c\ufe02"' });
});

it("gives an unknown or missing icon nothing", () => {
  expect(iconGlyphs("fa-light fa-paint-brush")).toEqual({});
  expect(iconGlyphs("")).toEqual({});
});

it("requests the hosted stylesheet when a bundle starts", () => {
  loadFontAwesome();
  const links = [...document.head.querySelectorAll("link")].map((link) => [link.rel, link.href]);
  expect(links).toEqual([["stylesheet", "https://ka-p.fontawesome.com/releases/v6.1.1/css/pro.min.css?token=da13958c29"]]);
});
