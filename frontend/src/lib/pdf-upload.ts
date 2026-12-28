// PDF uploads (frontend/apps/crates/components/src/pdf/upload.rs).
//
// Owns: the upload request of a user PDF and its outcome. Consumers: the course unit editor, the resource pages.
// Cases: pdf-upload.test.ts.
import { type Client, type PdfId, type Result } from "../contract/index";
import { api } from "./api";
import { readUpload, type UploadFailure } from "./media-upload";

export const STR_PDF_IS_TOO_LARGE = "This PDF is too large. A PDF can have up to 30 MB.";

/** The limit of the API. */
const MAX_PDF_BYTES = 30 * 1024 * 1024;

/** upload_pdf: creates a user PDF from the file, in one request. */
export async function uploadPdf(file: File, signal: AbortSignal | null, client: Pick<Client, "uploadFileWithAuthAbortable"> = api): Promise<Result<PdfId, UploadFailure>> {
  if (file.size > MAX_PDF_BYTES) {
    window.alert(STR_PDF_IS_TOO_LARGE);
    return { ok: false, error: "TooLarge" };
  }
  const answer = await client.uploadFileWithAuthAbortable("pdf.user.Create", {}, file, undefined, signal);
  const result = await readUpload(answer, STR_PDF_IS_TOO_LARGE);
  return result.ok ? { ok: true, value: result.value.id } : result;
}
