import { describe, expect, it, vi } from "vitest";
import type { Client } from "../contract/index";
import { uploadImage, uploadUserImage } from "./image-upload";
import { setLimits } from "./limits";

type Upload = Client["uploadFileWithAuthAbortable"];
const client = (answer: unknown) => {
  const upload = vi.fn(() => Promise.resolve(answer));
  return { upload, client: { uploadFileWithAuthAbortable: upload as Upload } };
};
const FILE = new File(["x"], "a.png", { type: "image/png" });
const failed = (status: number) => ({ result: { ok: false, error: { kind: "Empty" } }, status });

describe("image uploads", () => {
  it("a user image is created with its size in the query", async () => {
    const { upload, client: api } = client({ result: { ok: true, value: { id: "i" } }, status: 201 });
    const { signal } = new AbortController();
    expect(await uploadUserImage("Sticker", FILE, signal, api)).toEqual({ ok: true, value: "i" });
    expect(upload.mock.calls).toEqual([["image.user.Create", {}, FILE, { size: "Sticker", name: "a.png" }, signal]]);
    await uploadUserImage("Background", FILE, null, api);
    expect(upload.mock.lastCall).toEqual(["image.user.Create", {}, FILE, { size: "Sticker", background: true, name: "a.png" }, null]);
  });

  it("the file of an existing image goes to its library", async () => {
    const { upload, client: api } = client({ result: { ok: true, value: null }, status: 204 });
    expect(await uploadImage("i", "Global", FILE, null, api)).toEqual({ ok: true, value: null });
    expect(await uploadImage("i", "User", FILE, null, api)).toEqual({ ok: true, value: null });
    expect(upload.mock.calls).toEqual([
      ["image.Upload", { image_id: "i" }, FILE, undefined, null],
      ["image.user.Upload", { image_id: "i" }, FILE, undefined, null],
    ]);
  });

  it("413 says how large a picture can be; an abort and any other failure are told apart", async () => {
    setLimits({ pictureMb: 20 });
    const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    expect(await uploadUserImage("Sticker", FILE, null, client(failed(413)).client)).toEqual({ ok: false, error: "TooLarge" });
    expect(alert.mock.calls).toEqual([["This picture is too large. A picture can have up to 20 MB."]]);
    expect(await uploadUserImage("Sticker", FILE, null, client({ aborted: true }).client)).toEqual({ ok: false, error: "Aborted" });
    expect(await uploadUserImage("Sticker", FILE, null, client(failed(500)).client)).toEqual({ ok: false, error: "Other" });
    expect(alert).toHaveBeenCalledTimes(1);
  });
});
