import { expect, it, vi } from "vitest";
import type { Client } from "../contract/index";
import { STR_PDF_IS_TOO_LARGE, uploadPdf } from "./pdf-upload";
import { redirect } from "./routes";

vi.mock("./routes", async (importOriginal) => ({ ...(await importOriginal<typeof import("./routes")>()), redirect: vi.fn() }));

const FILE = new File(["x"], "a.pdf", { type: "application/pdf" });

it("creates the PDF in one request; 413 alerts with the PDF text", async () => {
  const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
  const upload = vi
    .fn()
    .mockResolvedValueOnce({ result: { ok: true, value: { id: "a" } }, status: 201 })
    .mockResolvedValueOnce({ result: { ok: false, error: { kind: "Empty" } }, status: 413 });
  const client = { uploadFileWithAuthAbortable: upload as Client["uploadFileWithAuthAbortable"] };
  expect(await uploadPdf(FILE, null, client)).toEqual({ ok: true, value: "a" });
  expect(upload.mock.calls[0]).toEqual(["pdf.user.Create", {}, FILE, undefined, null]);
  expect(await uploadPdf(FILE, null, client)).toEqual({ ok: false, error: "TooLarge" });
  expect(alert.mock.calls).toEqual([[STR_PDF_IS_TOO_LARGE]]);
  // One that is too large is not sent at all.
  const large = new File([], "b.pdf");
  Object.defineProperty(large, "size", { value: 31 * 1024 * 1024 });
  expect(await uploadPdf(large, null, client)).toEqual({ ok: false, error: "TooLarge" });
  expect(upload).toHaveBeenCalledTimes(2);
  expect(alert).toHaveBeenCalledTimes(2);
});

it("reports any other failure as such; 401 leads to the page for visitors and the caller never goes on", async () => {
  const alert = vi.spyOn(window, "alert").mockClear();
  const failure = { ok: false, error: { kind: "Empty" } };
  const upload = vi.fn().mockResolvedValueOnce({ result: failure, status: 500 }).mockResolvedValueOnce({ result: failure, status: 401 });
  const client = { uploadFileWithAuthAbortable: upload as Client["uploadFileWithAuthAbortable"] };
  expect(await uploadPdf(FILE, null, client)).toEqual({ ok: false, error: "Other" });
  expect(redirect).not.toHaveBeenCalled();
  const after = vi.fn();
  void uploadPdf(FILE, null, client).then(after, after);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(vi.mocked(redirect).mock.calls).toEqual([[{ User: "NoAuth" }, undefined]]);
  expect(after).not.toHaveBeenCalled();
  expect(alert).not.toHaveBeenCalled();
});
