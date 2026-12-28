// PDF uploads (frontend/apps/crates/components/src/pdf/upload.rs).
//
// Owns: the upload request of a user PDF and its outcome. Consumers: the course unit editor, the resource pages.
// Cases: pdf-upload.test.ts.
import { type Client, type PdfId, type Result } from "../contract/index";
import { api } from "./api";
import { askLimit, BYTES_IN_MB } from "./limits";
import { readUpload, type UploadFailure } from "./media-upload";

const STR_PDF_IS_TOO_LARGE = (mb: number): string => `This PDF is too large. A PDF can have up to ${mb} MB.`;

/** upload_pdf: creates a user PDF from the file, in one request. */
export async function uploadPdf(file: File, signal: AbortSignal | null, client: Pick<Client, "uploadFileWithAuthAbortable"> = api): Promise<Result<PdfId, UploadFailure>> {
  const most = await askLimit("pdfMb");
  if (file.size > most * BYTES_IN_MB) {
    window.alert(STR_PDF_IS_TOO_LARGE(most));
    return { ok: false, error: "TooLarge" };
  }
  const answer = await client.uploadFileWithAuthAbortable("pdf.user.Create", {}, file, undefined, signal);
  const result = await readUpload(answer, "pdfMb", STR_PDF_IS_TOO_LARGE);
  return result.ok ? { ok: true, value: result.value.id } : result;
}
