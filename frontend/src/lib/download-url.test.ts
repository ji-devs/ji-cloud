import { expect, it, vi } from "vitest";
import { downloadUrl } from "./download-url";

it("clicks a download link that is not in the document", () => {
  const clicked: string[][] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    clicked.push([this.href, this.download, String(this.isConnected)]);
  });
  downloadUrl("qr.png", "blob:abc");
  expect(clicked).toEqual([["blob:abc", "qr.png", "false"]]);
});
