import { expect, it } from "vitest";
import { MATRIX_IDENTITY } from "../../../../../../lib/math/mat4";
import { computeResizeInfo, STAGE_LEGACY } from "../../../../../../lib/stage";
import { moved } from "../../testing";
import { isClickOn, sideRem, stickerStyle } from "./helpers";

const HALF = computeResizeInfo({ x: 0, y: 0, width: 512, height: 384 }, STAGE_LEGACY);

it("stands in the middle of the 1024x768 stage, moved by fractions of the stage as it is now", () => {
  const style = stickerStyle([100, 50], moved(0.25, 0.5), true, HALF);
  expect(style).toMatchObject({ cursor: "pointer", position: "absolute", display: "block", width: "100rem", height: "50rem", left: "462rem", top: "359rem" });
  expect(style.transform).toMatch(/^matrix3d\(1, ?0, ?0, ?0, ?0, ?1, ?0, ?0, ?0, ?0, ?1, ?0, ?128, ?192, ?0, ?1\)$/);
});

it("has no size before its picture is here, and no pointer when a click does nothing", () => {
  expect(stickerStyle(null, MATRIX_IDENTITY, false, HALF)).toMatchObject({ cursor: "initial", width: "0", height: "0" });
  expect(sideRem(12.5)).toBe("12.5rem");
});

it("a click is on the box of the element, and on nothing that is not there", () => {
  const element = document.createElement("img");
  element.getBoundingClientRect = () => new DOMRect(10, 20, 30, 40);
  expect(isClickOn(element, { x: 25, y: 40 })).toBe(true);
  expect(isClickOn(element, { x: 9, y: 40 })).toBe(false);
  expect(isClickOn(element, { x: 25, y: 61 })).toBe(false);
  expect(isClickOn(undefined, { x: 25, y: 40 })).toBe(false);
});
