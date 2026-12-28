import { describe, expect, it } from "vitest";
import type { ModuleUpdateRequest } from "../../src/contract/index.ts";
import { answer } from "./api.ts";
import { CATALOG, editorPath, playerPath } from "./catalog.ts";
import { listHtml } from "./page.ts";
import { bundleOf, file, LEGACY_PATH, MEDIA_PATH, overlayFile } from "./server.ts";

const entry = CATALOG[0]!;
const moduleOf = (id: string): unknown => (answer("GET", `/v1/jig/module/draft/${id}`, undefined)?.json as { module: { body: unknown } }).module.body;

describe("the developer page's server", () => {
  it("lists a link to every editor and player, and serves the bundle of each", () => {
    const html = listHtml().replace(/&amp;/g, "&");
    for (const each of CATALOG) {
      expect(html).toContain(`href="${editorPath(each)}"`);
      expect(html.includes(`href="${playerPath(each)}"`)).toBe(each.playable);
      expect(bundleOf(editorPath(each))).toBe(`module/${each.slug}/edit`);
    }
    expect(bundleOf("/module/nothing/play/jig/a/b")).toBeUndefined();
  });

  it("answers the JIG and the module of an entry, and keeps a save", () => {
    expect(answer("GET", `/v1/jig/${entry.jigId}/draft`, undefined)).toMatchObject({ status: 200, json: { id: entry.jigId, jigData: { modules: [{ id: entry.moduleId, kind: entry.kind }] } } });
    expect(moduleOf(entry.moduleId)).toEqual(entry.body);
    const next = { memoryGame: { content: null } };
    expect(answer("PATCH", `/v1/module/draft/${entry.moduleId}`, { body: next })).toEqual({ status: 204 });
    expect(moduleOf(entry.moduleId)).toEqual(next);
  });

  it("can play a new module once its editor saved it as complete", () => {
    const made = CATALOG.find(({ playable }) => !playable);
    if (made === undefined) throw new Error("no new module");
    const isPlayable = (): unknown => answer("GET", `/v1/jig/${made.jigId}/draft`, undefined)?.json;
    const modules = (is_complete: boolean): object => ({ jigData: { modules: [{ id: made.moduleId, is_complete }] } });
    expect(isPlayable()).toMatchObject(modules(false));
    answer("PATCH", `/v1/module/draft/${made.moduleId}`, { body: null, index: null, isComplete: true, jigId: made.jigId } satisfies ModuleUpdateRequest);
    expect(isPlayable()).toMatchObject(modules(true));
  });

  it("knows no other module and no other route", () => {
    expect(answer("GET", "/v1/jig/module/draft/00000000-0000-4000-8000-000000000000", undefined)?.status).toBe(404);
    expect(answer("DELETE", `/v1/jig/${entry.jigId}`, undefined)).toBeUndefined();
  });

  it("serves your own files over those of the media host, and nothing outside their directory", () => {
    const samples = new URL("./samples/", import.meta.url).pathname;
    expect(overlayFile(samples, `${MEDIA_PATH}/audio.mp3`)?.contentType).toBe("audio/mpeg");
    expect(overlayFile(samples, `${MEDIA_PATH}/missing.mp3`)).toBeUndefined();
    expect(overlayFile(`${samples}inner`, `${MEDIA_PATH}/%2e%2e/audio.mp3`)).toBeUndefined();
  });

  it("stands in for the host of the old slides", () => {
    const { legacy } = CATALOG.find((each) => each.legacy !== undefined)!;
    expect(JSON.parse(String(file(`${LEGACY_PATH}/transcode/games/${legacy?.game}/json/slides/s1.json`)?.body))).toEqual(legacy?.slide);
    expect(file(`${LEGACY_PATH}/transcode/games/${legacy?.game}/media/slides/s1/full.png`)?.contentType).toBe("image/png");
    expect(file(`${LEGACY_PATH}/transcode/games/unknown/json/slides/s1.json`)).toBeUndefined();
  });
});
