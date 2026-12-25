import { afterEach, expect, it, vi } from "vitest";
import { PanicError } from "../../../lib/crash";
import { imageDataTransferToImage, imageDataTransferToJson, parseImageDataTransfer, webToImage } from "./types";

const ID = "11111111-2222-4333-8444-555555555555";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

it("writes serde's JSON with the keys in declaration order", () => {
  expect(imageDataTransferToJson({ Image: { kind: "gif", lib: "User", id: ID } })).toBe(`{"Image":{"id":"${ID}","lib":"User","kind":"gif"}}`);
  expect(imageDataTransferToJson({ Web: "https://example.com/a.png" })).toBe('{"Web":"https://example.com/a.png"}');
});

it("reads both payloads back, and a payload without a kind is a PNG", () => {
  expect(parseImageDataTransfer('{"Web":"https://example.com/a.png"}')).toEqual({ Web: "https://example.com/a.png" });
  expect(parseImageDataTransfer(`{"Image":{"id":"${ID}","lib":"Global"}}`)).toEqual({ Image: { id: ID, lib: "Global", kind: "png" } });
});

it.each(["", "null", "{}", '{"Web":"not a url"}', `{"Image":{"id":"x","lib":"Global","kind":"png"}}`, `{"Image":{"id":"${ID}","lib":"global","kind":"png"}}`])(
  "crashes on data that is no payload: %s",
  (json) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => parseImageDataTransfer(json)).toThrow(PanicError);
  },
);

it("a dragged library image is used as it is", async () => {
  const image = { id: ID, lib: "Global", kind: "png" } as const;
  await expect(imageDataTransferToImage({ Image: image })).resolves.toEqual({ ok: true, value: image });
});

it.each([["Image", "png"], [{ Animation: "Gif" }, "gif"]] as const)("a web image is copied by the API: %j is a %s", async (kind, file) => {
  const withAuth = vi.fn().mockResolvedValue({ ok: true, value: { id: ID, kind } });
  await expect(webToImage("https://example.com/a", { withAuth })).resolves.toEqual({ ok: true, value: { id: ID, lib: "Web", kind: file } });
  expect(withAuth.mock.calls).toEqual([["media.Create", {}, { url: "https://example.com/a" }]]);
});

it("any other media kind is unreachable, a failure is an Err", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await expect(webToImage("https://example.com/a", { withAuth: vi.fn().mockResolvedValue({ ok: true, value: { id: ID, kind: "Pdf" } }) })).rejects.toThrow(PanicError);
  await expect(webToImage("https://example.com/a", { withAuth: vi.fn().mockResolvedValue({ ok: false, error: { kind: "Connection" } }) })).resolves.toEqual({ ok: false, error: null });
});
