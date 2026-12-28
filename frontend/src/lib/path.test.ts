import { afterEach, describe, expect, it } from "vitest";
import { audioLibUrl, configCdnUrl, imageLib, imageLibUrl, legacyCdnUrl, mediaUi, moduleImageUrl, pdfLibUrl } from "./path";
import { goToUrl } from "./routes";

const ID = "00000000-0000-4000-8000-0000000000a1";
const UPLOADS = "http://localhost:9000/test-bucket";
const MEDIA = "http://localhost:4102";

afterEach(() => goToUrl("/"));

describe("media URLs", () => {
  it("library files (shared media.rs media_key)", () => {
    expect(imageLibUrl("Global", "Original", ID)).toBe(`${UPLOADS}/media/global/${ID}/original.png`);
    expect(imageLibUrl("User", "Resized", ID)).toBe(`${UPLOADS}/media/user/${ID}/resized.png`);
    expect(imageLibUrl("Web", "Thumbnail", ID)).toBe(`${UPLOADS}/media/web/${ID}/thumbnail.png`);
    expect(audioLibUrl("User", ID)).toBe(`${UPLOADS}/media/user/${ID}/audio.mp3`);
    expect(pdfLibUrl("User", ID)).toBe(`${UPLOADS}/media/user/${ID}/document.pdf`);
  });

  it("a GIF has one file for every size", () => {
    expect(moduleImageUrl("Global", "gif", "Thumbnail", ID)).toBe(`${UPLOADS}/media/global/${ID}/animation.gif`);
    expect(moduleImageUrl("Global", "png", "Thumbnail", ID)).toBe(`${UPLOADS}/media/global/${ID}/thumbnail.png`);
  });

  it("files on the media host, and the legacy games", () => {
    expect(mediaUi("a/b.svg")).toBe(`${MEDIA}/ui/a/b.svg`);
    expect(configCdnUrl("x.json")).toBe(`${MEDIA}/config/x.json`);
    expect(legacyCdnUrl("7/a.png")).toBe("http://localhost:4106/transcode/games/7/a.png");
    goToUrl("/?example=true");
    expect(legacyCdnUrl("7/a.png")).toBe(`${MEDIA}/legacy/examples/7/a.png`);
  });

  it("imageLib, the form of the image elements (ts-utils/path.ts:58-107)", () => {
    expect(imageLib({ lib: "global", size: "original", id: ID })).toBe(`${UPLOADS}/media/global/${ID}/original.png`);
    expect(imageLib({ lib: "user", size: "full", id: ID })).toBe(`${UPLOADS}/media/user/${ID}/resized.png`);
    expect(imageLib({ lib: "web", size: "thumb", id: ID })).toBe(`${UPLOADS}/media/web/${ID}/thumbnail.png`);
    expect(imageLib({ lib: "user", size: "thumb", id: ID, kind: "gif" })).toBe(`${UPLOADS}/media/user/${ID}/animation.gif`);
    expect(imageLib({ lib: "screenshot", size: "thumb", id: "j/m" })).toBe(`${UPLOADS}/screenshot/j/m/thumb.jpg`);
    expect(imageLib({ lib: "screenshot", size: "original", id: "j/m" })).toBe(`${UPLOADS}/screenshot/j/m/full.jpg`);
    expect(imageLib({ lib: "mock", size: "full", id: "a.png" })).toBe(`${MEDIA}/ui/mock/resized/a.png`);
  });
});
