import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { EmbedContent } from "../../../../contract/index";
import { defaultDesignBaseContent } from "../../../../lib/module-body/design";
import type { Base } from "../../../groups/design/play/kind/base/state";
import { newEmbed } from "../../../systems/stickers/embed/types/types";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";

vi.mock("../../../../lib/audio/mixer");

const NIL = "00000000-0000-0000-0000-000000000000";
const JIG = "00000000-0000-4000-8000-0000000000b0";

// Loads the player outside the tests' time limit.
beforeAll(() => import("./index"), 60_000);
beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it.each([{ jigId: NIL }, { resourceId: NIL }, { playlistId: NIL }, { courseId: NIL }])("plays its own text and video on the nil asset %o, without a JIG but with the play button", async (assetId) => {
  const { embedPlay } = await import("./index");
  const opts = embedPlay.createOpts?.(assetId, JIG);
  expect(opts).toMatchObject({ assetId, moduleId: JIG, skipLoadJig: true });
  expect(opts?.skipPlay).toBeUndefined();
  const content = opts?.forceRaw?.content;
  expect([content?.mode, content?.base.theme, content?.base.instructions.text]).toEqual(["Quiz", "Chalkboard", "Heya World!"]);
  const [text, embed, ...others] = content?.base.stickers ?? [];
  expect(text !== undefined && "Text" in text && text.Text.value).toContain("Hello World this is a long line of text");
  expect(embed).toMatchObject({ Embed: { host: { Youtube: { url: "LUQksiZ2TVw", captions: true, autoplay: true, muted: false, start_at: null, end_at: null, done_action: null } } } });
  expect(others).toEqual([]);
});

it("takes the module's own data for every other asset, and crashes on a second URL in the same page", async () => {
  const { embedPlay } = await import("./index");
  expect(embedPlay.createOpts?.({ jigId: JIG }, NIL)).toMatchObject({ forceRaw: undefined, skipLoadJig: false });
  expect(() => embedPlay.createOpts?.({ jigId: NIL }, NIL)).toThrow();
});

it("reads what an editor's preview sends", async () => {
  const { embedPlay } = await import("./index");
  const assist = { text: "Go", audio: null, always_show: false };
  const content: EmbedContent = {
    editor_state: { step: "Four", steps_completed: ["Two"] },
    mode: "Forms",
    base: { ...defaultDesignBaseContent("Chalkboard"), instructions: assist, feedback: assist },
  };
  expect(embedPlay.decodeRaw({ content })).toEqual({ ok: true, value: { content } });
  expect(embedPlay.decodeRaw({ content: undefined })).toEqual({ ok: true, value: { content: null } });
  for (const key of ["editor_state", "mode", "base"]) expect(embedPlay.decodeRaw({ content: { ...content, [key]: undefined } }).ok).toBe(false);
  expect(embedPlay.decodeRaw({ content: { ...content, mode: "NoSuchMode" } }).ok).toBe(false);
});

it.each(rawDataRows("embed").map((row) => [row.variant, row] as const))("the recorded message [%s] is answered as recorded", async (_variant, { message, accepted }) => {
  const { embedPlay } = await import("./index");
  expect(receives(embedPlay.decodeRaw, message)).toBe(accepted);
});

it("refuses a board with an embed that cannot be shown before anything is made", async () => {
  const { embedPlay } = await import("./index");
  const check = (url: string) => () => embedPlay.checkRender?.({ stickers: [{ Embed: newEmbed({ Vimeo: { url, captions: false, muted: false, autoplay: false, start_at: null, end_at: null, done_action: null } }) }] } as Partial<Base> as Base);
  expect(check("no link")).toThrow();
  expect(check("123456789")).not.toThrow();
  expect(embedPlay.checkRender).toBeDefined();
});
