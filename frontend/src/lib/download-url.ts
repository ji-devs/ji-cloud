// A forced download (frontend/apps/crates/utils/src/js_wrappers.rs download_url).
//
// Consumers: the QR dialog, admin images, the student code export. Cases: download-url.test.ts.

/** download_url: clicks a link that is never put into the document. */
export function downloadUrl(filename: string, url: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
}
