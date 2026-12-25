import { afterEach, beforeEach, expect, it } from "vitest";
import type { Body, PosterModuleData } from "../../../../contract/index";
import { fakeApi, find, press, queryAll, settle, stubKidsBrowser, textOf, type, type FakeApi } from "../../testing";
import { saveAndLeave } from "../actions";
import { answers, canGoOn, chooseActivity, closeStudios, lastSaved, openNew, openSaved, PICTURE_1, RECORDING, takePictureBy } from "../testing";
import { fontSize, richTextWords } from "./state";

let api: FakeApi;
beforeEach(() => {
  stubKidsBrowser();
  api = fakeApi();
  api.replies = answers();
});
afterEach(closeStudios);

const field = (): HTMLInputElement => queryAll("label input").at(-1) as HTMLInputElement;
const onPicture = (): HTMLElement => find('[data-slot="poster-words"]');

function contentOf(body: Body): NonNullable<PosterModuleData["content"]> {
  if (!("poster" in body) || body.poster.content === null) throw new Error("no poster");
  return body.poster.content;
}

async function savedPoster(words: string): Promise<Body> {
  const { studio, leave } = openNew();
  chooseActivity("Talking Poster");
  await takePictureBy("Choose a picture");
  type(field(), words);
  saveAndLeave(studio);
  await settle();
  leave();
  return lastSaved(api).body;
}

it("sizes the words to one line", () => {
  expect(fontSize("My dog")).toBe(110);
  expect(fontSize("")).toBe(110);
  expect(fontSize("My very good and kind and happy little dog at home")).toBe(53.52644836272037);
  // Wide letters, capitals and all others
  expect(fontSize("M".repeat(100))).toBe(17);
  expect(fontSize("É".repeat(100))).toBeCloseTo(21.25, 10);
  expect(fontSize("א".repeat(100))).toBeCloseTo(1700 / 62, 10);
});

it("shows the words on the picture", async () => {
  openNew();
  chooseActivity("Talking Poster");
  expect(textOf("main > section > div:last-child > p")).toBe("Choose a picture. Then add words or a recording.");
  await takePictureBy("Choose a picture");
  expect(onPicture().textContent).toBe("");
  expect(canGoOn()).toBe(false);
  type(field(), "My dog");
  expect([onPicture().textContent, onPicture().dir]).toEqual(["My dog", "auto"]);
  expect(canGoOn()).toBe(true);
  type(field(), "  ");
  expect(canGoOn()).toBe(false);
});

it("saves the words as the text editor writes them", async () => {
  const body = await savedPoster(' My "dog" ');
  const { base, audio, play_settings } = contentOf(body);
  expect([audio, play_settings, base.theme]).toEqual([null, { next: "ClickNext" }, "Jigzi"]);
  expect(base.backgrounds.layer_1).toEqual({ Image: PICTURE_1 });
  expect(base.stickers).toHaveLength(1);
  const [sticker] = base.stickers;
  if (sticker === undefined || !("Text" in sticker)) throw new Error("no text");
  expect(sticker.Text.value).toBe('{"boxColor":"#ffffffe6","content":[{"children":[{"color":"#1b2250","element":"H1","fontSize":110.0,"text":"My \\"dog\\""}]}],"version":"0.1.0"}');
  expect(sticker.Text.transform.translation).toEqual([0, 0.36, 0]);
});

it("writes a size with a fraction as it is", async () => {
  const body = await savedPoster("My very good and kind and happy little dog at home");
  expect(JSON.stringify(body)).toContain('\\"fontSize\\":53.52644836272037,');
});

it("opens the words of the first text, and drops everything else on the picture", async () => {
  const body = await savedPoster("x");
  const content = contentOf(body);
  const [sticker] = content.base.stickers;
  if (sticker === undefined || !("Text" in sticker)) throw new Error("no text");
  const second = structuredClone(sticker);
  sticker.Text.value = '{"version":"0.1.0","content":[{"children":[{"text":"a"}]},{"children":[{"text":" "}]},{"children":[{"text":"b"}]}]}';
  content.base.stickers = [sticker, second];
  content.base.theme = "Chalkboard";
  content.audio = RECORDING;
  const { studio } = openSaved(body, { kind: "Poster" });
  expect(field().value).toBe("a b");
  type(field(), "a b c");
  saveAndLeave(studio);
  await settle();
  const again = contentOf(lastSaved(api).body);
  expect([again.base.stickers.length, again.base.theme, again.audio]).toEqual([1, "Chalkboard", RECORDING]);
  type(field(), "");
  saveAndLeave(studio);
  await settle();
  expect(contentOf(lastSaved(api).body).base.stickers).toEqual([]);
  press("Next");
});

it("writes half an emoji so that the text can be read again", async () => {
  const body = await savedPoster("dog\ud83d");
  const [sticker] = contentOf(body).base.stickers;
  if (sticker === undefined || !("Text" in sticker)) throw new Error("no text");
  expect(richTextWords(sticker.Text.value)).toBe("dog\ufffd");
  expect(sticker.Text.value).not.toMatch(/\\ud83d/i);
});

it("gives up to 6 no words", async () => {
  openNew("upToSix");
  chooseActivity("Talking Poster");
  await takePictureBy("Choose a picture");
  expect(queryAll("label input")).toHaveLength(1);
  expect(queryAll("button[aria-expanded]")).toEqual([]);
  expect(textOf("main > section > div:last-child > p")).toBe("Choose a picture. Then record what it says.");
});

it("reads only the text editor's value", () => {
  expect(richTextWords("no json")).toBeUndefined();
  expect(richTextWords('{"content":"x"}')).toBeUndefined();
  expect(richTextWords("[]")).toBeUndefined();
  expect(richTextWords('{"content":[]}')).toBe("");
  expect(richTextWords('{"content":[{"text":"a","children":[{"text":"b"},{"children":[{"text":"c"}]}]}]}')).toBe("abc");
});
