import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it } from "vitest";
import { byText, click, get, stubBrowser, unmountAll } from "../overlay/testing";
import { dialogComingSoon, dialogLimit, dialogPlay, messageLines } from "./paywall-dialog";

beforeEach(stubBrowser);
afterEach(unmountAll);

it("gives an empty line before and after an indented text", () => {
  expect(messageLines("\n    a\n    b\n  ")).toEqual(["", "a", "b", ""]);
  expect(messageLines("a\n")).toEqual(["a"]);
});

it("the limit dialog closes with No, thanks and links to the plans", () => {
  dialogLimit("a");
  flush();
  expect(get("a", HTMLAnchorElement).getAttribute("href")).toContain("pricing");
  click(byText("No, thanks"));
  expect(document.querySelector("dialog")).toBeNull();
});

it("the play dialog has no such button and closes from the layer", () => {
  dialogPlay("a");
  flush();
  expect(document.body.textContent).not.toContain("No, thanks");
  const layer = get("dialog", HTMLElement).previousElementSibling;
  if (layer instanceof HTMLElement) click(layer);
  expect(document.querySelector("dialog")).toBeNull();
});

it("the coming soon dialog has only OK, which closes it", () => {
  dialogComingSoon("a");
  flush();
  expect(document.querySelector("dialog a")).toBeNull();
  expect([...document.querySelectorAll("dialog button")].map((button) => button.textContent.trim())).toEqual(["OK"]);
  click(byText("OK"));
  expect(document.querySelector("dialog")).toBeNull();
});
