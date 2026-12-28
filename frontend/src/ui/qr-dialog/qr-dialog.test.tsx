import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, component, get, mount, stubBrowser, unmountAll } from "../overlay/testing";
import { qrCodeSvg } from "./qr-code";
import { QrDialog, qrFileName } from "./qr-dialog";

const download = vi.hoisted(() => vi.fn());
vi.mock("../../lib/download-url", () => ({ downloadUrl: download }));

let blob: Blob | undefined;
beforeEach(() => {
  stubBrowser();
  URL.createObjectURL = (object) => {
    if (object instanceof Blob) blob = object;
    return "blob:qr";
  };
  URL.revokeObjectURL = vi.fn();
});
afterEach(unmountAll);

it("shows the code of the student page on this origin, and saves it", async () => {
  const onClose = vi.fn();
  mount(() => <QrDialog code="000123" jigName="My Jig" codeName="Class A" onClose={onClose} />);
  expect(get("img", HTMLImageElement).src).toBe("blob:qr");
  expect(await blob?.text()).toBe(qrCodeSvg(`${window.location.origin}/kids/000123`, 200));
  expect(blob?.type).toBe("image/svg+xml");
  click(get('[title="Download"]', HTMLElement));
  expect(download).toHaveBeenCalledWith("Class-A_000123_My-Jig.svg", "blob:qr");
  expect(onClose).not.toHaveBeenCalled();
});

it("closes on the X, on the layer beside it and on the dialog's own edge, not on its content", () => {
  const onClose = vi.fn();
  mount(() => <QrDialog code="000123" jigName="My Jig" codeName={null} onClose={onClose} />);
  click(get("img", HTMLImageElement));
  expect(onClose).not.toHaveBeenCalled();
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  expect(onClose).toHaveBeenCalledTimes(1);
  onClose.mockClear();
  click(component("FaButton"));
  expect(onClose).toHaveBeenCalledTimes(1);
  click(get("dialog", HTMLElement));
  expect(onClose).toHaveBeenCalledTimes(2);
  const layer = get("dialog", HTMLElement).previousElementSibling;
  if (layer instanceof HTMLElement) click(layer);
  expect(onClose).toHaveBeenCalledTimes(3);
});

it("names the file without a code name after the code and the JIG", () => {
  expect(qrFileName("000123", "A b  c", null)).toBe("000123_A-b--c.svg");
  expect(qrFileName("000123", "Why? 1/2", "שלום")).toBe("שלום_000123_Why-12.svg");
});
