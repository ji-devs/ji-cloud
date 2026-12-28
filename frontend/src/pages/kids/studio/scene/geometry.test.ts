import { expect, it } from "vitest";
import { area, AREA_LIMITS, hold, middle, pictureLayer, readPicture } from "./geometry";

it("keeps a round area inside the picture", () => {
  expect(hold(AREA_LIMITS, [0, 0])).toEqual([0.06, 0.10666666666666666]);
  expect(hold(AREA_LIMITS, [2, 2])).toEqual([0.94, 0.8933333333333333]);
  expect(hold(AREA_LIMITS, [0.3, 0.4])).toEqual([0.3, 0.4]);
});

it("saves an area by its corner and reads its middle", () => {
  const trace = area([0.5, 0.5], "Correct");
  expect(trace).toMatchObject({ kind: "Correct", audio: null, text: null, shape: { Ellipse: [0.06, 0.10666666666666666] } });
  expect(trace.transform.translation).toEqual([0.44, 0.3933333333333333, 0]);
  expect(middle(trace)).toEqual([0.5, 0.5]);
});

it("reads only a picture from the first layer", () => {
  const image = { id: "a", lib: "User", kind: "png" } as const;
  expect(readPicture({ layer_1: { Image: image }, layer_2: null })).toEqual(image);
  expect(readPicture({ layer_1: { Color: null }, layer_2: { Image: image } })).toBeNull();
  expect(readPicture({ layer_1: null, layer_2: null })).toBeNull();
  expect([pictureLayer(null), pictureLayer(image)]).toEqual([null, { Image: image }]);
});
