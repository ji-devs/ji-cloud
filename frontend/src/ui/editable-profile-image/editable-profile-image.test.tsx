import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../lib/mutable";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../overlay/testing";
import { OverlayContainer } from "../overlay-container/overlay-container";
import { EditableProfileImage } from "./editable-profile-image";

const mocks = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock("../../lib/image-upload", () => ({ uploadUserImage: mocks.upload }));

const saved = new Array<string | null>();
const imageId = createMutable<string | null>("image-1");
beforeEach(() => {
  stubBrowser();
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:picture");
  mocks.upload.mockReset();
  saved.length = 0;
  imageId.set("image-1");
  mount(() => (
    <>
      <EditableProfileImage
        imageId={imageId.signal()}
        givenName="Uma"
        familyName="One"
        onSave={(id) => {
          saved.push(id);
          imageId.set(id);
        }}
      />
      <OverlayContainer />
    </>
  ));
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const settle = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 2));
  flush();
};
const openPopup = (): void => click(get('[data-testid="editableProfileImage.edit"]', HTMLElement));
const isOpen = (): boolean => document.body.textContent.includes("Profile picture");
const fileInput = (): HTMLInputElement | null => document.querySelector('[data-testid="editableProfileImage.file"]');

it("deletes the picture only when saved", async () => {
  openPopup();
  click(byText("Delete"));
  expect([fileInput() === null, saved]).toEqual([false, []]);
  click(byText("Save"));
  await settle();
  expect([saved, isOpen()]).toEqual([[null], false]);
});

it("forgets an unsaved choice when it is closed", () => {
  openPopup();
  click(byText("Delete"));
  click(get('[data-slot="close"] button', HTMLElement));
  expect(isOpen()).toBe(false);
  openPopup();
  expect(fileInput()).toBeNull();
});

it("stays open with a message when the upload fails, so that it can be tried again", async () => {
  mocks.upload.mockResolvedValue({ ok: false, error: "Other" });
  openPopup();
  click(byText("Delete"));
  Object.defineProperty(fileInput(), "files", { value: [new File(["x"], "me.png", { type: "image/png" })] });
  fileInput()?.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  click(byText("Save"));
  await settle();
  expect([saved, isOpen()]).toEqual([[], true]);
  expect(document.body.textContent).toContain("We couldn’t upload this picture.");
});

it("uploads a chosen file, saves its id and closes", async () => {
  mocks.upload.mockResolvedValue({ ok: true, value: "image-3" });
  openPopup();
  click(byText("Delete"));
  const file = new File(["x"], "me.png", { type: "image/png" });
  Object.defineProperty(fileInput(), "files", { value: [file] });
  fileInput()?.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(document.querySelector('img[src="blob:picture"]')).not.toBeNull();
  click(byText("Save"));
  await settle();
  expect(mocks.upload.mock.calls[0]?.slice(0, 3)).toEqual(["UserProfile", file, null]);
  expect([saved, isOpen()]).toEqual([["image-3"], false]);
});
