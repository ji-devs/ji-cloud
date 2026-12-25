import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it } from "vitest";
import { fakeApi, hasButton, press, queryAll, settle, stubKidsBrowser, textOf, type, type FakeApi } from "../../testing";
import { saveAndLeave } from "../actions";
import { answers, canGoOn, chooseActivity, closeStudios, goToSay, lastSaved, openNew, openSaved, PICTURE_1, PICTURE_2, point, positions, stubSizes, takePictureBy } from "../testing";

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  stubSizes();
  api = fakeApi();
  api.replies = answers();
});
afterEach(closeStudios);

const things = (): HTMLElement[] => queryAll('[data-slot="thing"]');
const chosen = (): string => things().map((thing) => thing.getAttribute("aria-pressed")).join();

async function openDrag(count: number): Promise<ReturnType<typeof openNew>> {
  const opened = openNew();
  chooseActivity("Drag & Drop");
  await takePictureBy("Choose a picture");
  for (let at = 0; at < count; at++) await takePictureBy("Add a thing", at === 1 ? 2 : 1);
  return opened;
}

function load(thing: HTMLElement | undefined, naturalWidth: number, naturalHeight: number): void {
  const picture = thing?.querySelector("img");
  Object.defineProperties(picture, { naturalWidth: { configurable: true, value: naturalWidth }, naturalHeight: { configurable: true, value: naturalHeight } });
  picture?.dispatchEvent(new Event("load"));
  flush();
}

it("puts things on the picture, moves them and takes them away", async () => {
  openNew();
  chooseActivity("Drag & Drop");
  expect(hasButton("Add a thing")).toBe(false);
  expect(queryAll("button[aria-expanded]")).toEqual([]);
  await takePictureBy("Choose a picture");
  expect(textOf('[data-slot="scene"]')).toBe("Things wait here at the start");
  expect(textOf("main > section > div:last-child > p")).toBe("Choose a picture and add at least 2 things.");
  expect(hasButton("Remove the one I chose")).toBe(false);
  await takePictureBy("Add a thing");
  expect(canGoOn()).toBe(false);
  await takePictureBy("Add a thing", 2);
  expect(canGoOn()).toBe(true);
  expect(positions("thing")).toEqual(["17% 30%", "30% 30%"]);
  expect(chosen()).toBe("false,true");
  point(things()[0] as Element, "pointerdown", 270, 200);
  expect(chosen()).toBe("true,false");
  point(things()[0] as Element, "pointermove", 270, 5000);
  expect(positions("thing")[0]).toBe("17% 68%");
  things()[1]?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", cancelable: true }));
  flush();
  expect(positions("thing")[1]).toBe("30% 28%");
  press("Remove the one I chose");
  expect(positions("thing")).toEqual(["30% 28%"]);
  expect(hasButton("Remove the one I chose")).toBe(false);
  // PB-Q-kids-studio-11: by the number of things
  await takePictureBy("Add a thing");
  expect(positions("thing")[1]).toBe("30% 30%");
  for (let count = 2; count < 6; count++) await takePictureBy("Add a thing");
  expect(things()).toHaveLength(6);
  expect(hasButton("Add a thing")).toBe(false);
});

it("saves the things with their right places, and opens them", async () => {
  const first = await openDrag(3);
  point(things()[0] as Element, "pointerdown", 270, 200);
  point(things()[0] as Element, "pointermove", 400, 250);
  point(things()[0] as Element, "pointerup", 400, 250);
  load(things()[0], 400, 300);
  load(things()[1], 300, 600);
  load(things()[2], 400, 300);
  goToSay();
  type(queryAll("textarea")[0] as HTMLTextAreaElement, "Go");
  saveAndLeave(first.studio);
  await settle();
  const { body } = lastSaved(api);
  if (!("dragDrop" in body) || body.dragDrop.content === null) throw new Error("no things");
  const { content } = body.dragDrop;
  expect(content.instructions.text).toBe("Go");
  expect(content.backgrounds.layer_1).toEqual({ Image: PICTURE_1 });
  const sprites = content.items.map(({ sticker, kind }) => {
    if (!("Sprite" in sticker) || kind === "Static") throw new Error("not a thing");
    return { image: sticker.Sprite.image, ...sticker.Sprite.transform, target: kind.Interactive.target_transform };
  });
  expect(sprites.map(({ image }) => image)).toEqual([PICTURE_1, PICTURE_2, PICTURE_1]);
  expect(sprites.map(({ translation }) => translation)).toEqual([
    [2.5 / 3 - 0.5, 0.39, 0],
    [0, 0.39, 0],
    [0.5 / 3 - 0.5, 0.39, 0],
  ]);
  const near = (scale: number): unknown => expect.closeTo(scale, 10);
  expect(sprites.map(({ scale }) => scale)).toEqual([
    [near(0.624), near(0.624), 1],
    [near(0.36), near(0.36), 1],
    [near(0.624), near(0.624), 1],
  ]);
  expect(sprites[0]?.target?.translation).toEqual([near(-0.2), near(-0.1), 0]);
  expect(content.item_targets?.map(({ sticker_idx, trace_idx }) => [sticker_idx, trace_idx])).toEqual([
    [0, 0],
    [0, 2],
    [1, 1],
    [2, 0],
    [2, 2],
  ]);
  expect(content.target_areas.map(({ trace }) => trace.kind)).toEqual(["Regular", "Regular", "Regular"]);
  first.leave();
  const { studio, resume } = openSaved(body, { kind: "DragDrop" });
  expect(positions("thing")).toEqual(["30% 40%", "30% 30%", "43% 30%"]);
  expect(chosen()).toBe("false,false,false");
  load(things()[0], 400, 300);
  expect(studio.changed.get()).toBe(false);
  press("Back");
  expect(resume).toHaveBeenCalledOnce();
});

it("counts another size of a picture as a change, and a picture without a size as none", async () => {
  const { studio } = await openDrag(1);
  studio.changed.set(false);
  load(things()[0], 0, 0);
  expect(studio.changed.get()).toBe(false);
  load(things()[0], 400, 300);
  expect(studio.changed.get()).toBe(true);
});

it("saves no targets for a picture without things", async () => {
  const { studio } = await openDrag(0);
  saveAndLeave(studio);
  await settle();
  const { body } = lastSaved(api);
  if (!("dragDrop" in body) || body.dragDrop.content === null) throw new Error("no things");
  expect([body.dragDrop.content.items, body.dragDrop.content.target_areas]).toEqual([[], []]);
  expect("item_targets" in body.dragDrop.content).toBe(false);
});
