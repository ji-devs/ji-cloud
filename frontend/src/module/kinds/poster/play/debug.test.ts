import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { identityTransform } from "../../../../lib/module-body/body";
import { textFromStr } from "../../../../lib/module-body/design";

const NIL = "00000000-0000-0000-0000-000000000000";
const JIG = "00000000-0000-4000-8000-0000000000b0";

// Loads the player outside the tests' time limit.
beforeAll(() => import("./index"), 60_000);
beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it.each([{ jigId: NIL }, { resourceId: NIL }, { playlistId: NIL }, { courseId: NIL }])("gives the nil asset %o its fixture, which starts without a JIG", async (assetId) => {
  const { init, settings } = await import("./debug");
  init(assetId);
  const { data, skipLoadJig } = settings();
  expect(skipLoadJig).toBe(true);
  expect(data?.content).toMatchObject({ mode: "Poster", audio: null, play_settings: { next: "ClickNext" }, base: { theme: "Chalkboard", instructions: { text: "Heya World!" }, stickers: [{ Text: {} }] } });
});

it("leaves every other asset alone, and crashes on a second one in the same page", async () => {
  const { init, settings } = await import("./debug");
  expect(() => settings()).toThrow();
  init({ jigId: JIG });
  expect(settings()).toEqual({ skipLoadJig: false });
  expect(() => init({ jigId: NIL })).toThrow();
  expect(settings()).toEqual({ skipLoadJig: false });
});

it("the player crashes before it shows anything of a poster with an embed that cannot be shown", async () => {
  const { posterPlay } = await import("./index");
  const text = { Text: textFromStr("Hello") };
  const embed = { Embed: { host: { Edpuzzle: { url: "x" } }, transform: identityTransform() } };
  const check = (stickers: unknown[]) => () => posterPlay.checkRender?.({ stickers } as never);
  expect(check([text])).not.toThrow();
  expect(check([text, embed])).toThrow();
});

it("the player takes the module's own data for every other asset", async () => {
  const { posterPlay } = await import("./index");
  expect(posterPlay.createOpts?.({ jigId: JIG }, NIL)).toMatchObject({ forceRaw: undefined, skipLoadJig: false });
});
