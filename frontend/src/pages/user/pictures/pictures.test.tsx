import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { UserImageUse, UserImageUsesResponse } from "../../../contract/index";
import { setLimits } from "../../../lib/limits";
import { byText, click, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { hasCrashed, makeProfile, requests, settle, signIn, stubApi, uuid, type Answers } from "../testing";
import { PicturesPage } from "./pictures";

const mocks = vi.hoisted(() => ({ toasts: new Array<string>(), confirms: true, upload: vi.fn() }));
vi.mock("../../../ui/toasts/toasts", async (original) => (await import("../testing")).recordToasts(await original(), mocks.toasts));
vi.mock("../../../lib/image-upload", async (original) => ({ ...(await original<object>()), uploadUserImage: mocks.upload }));
vi.mock("../../../ui/confirm/confirm", () => ({ confirm: () => Promise.resolve(mocks.confirms) }));

const LIST = "GET /v1/user/me/image";
const picture = (at: number, name = "", kind = "png") => ({ metadata: { id: uuid(at), size: "Sticker", kind, name } });
const usesOf = (at: number): string => `GET /v1/user/me/image/${uuid(at)}/uses`;
const NOWHERE: UserImageUsesResponse = { uses: [], usedByOthers: 0 };

let answers: Answers;
let sent: ReturnType<typeof stubApi>;

beforeEach(async () => {
  stubBrowser();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.toasts.length = 0;
  mocks.confirms = true;
  answers = {
    [LIST]: [200, { images: [picture(1, "dog.png"), picture(2, "", "gif")], has_more: true }],
    [`${LIST}?after=${uuid(2)}`]: [200, { images: [picture(3, "cat.png")], has_more: false }],
    [usesOf(1)]: [200, NOWHERE],
  };
  sent = stubApi(answers);
  await signIn(makeProfile());
});
afterEach(() => {
  const crashed = hasCrashed();
  unmountAll();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  expect(crashed).toBe(false);
});

async function open(): Promise<void> {
  mount(() => <PicturesPage />);
  await settle();
}
const pictures = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-testid="pictures.picture"]')];
const names = (): string[] => pictures().map((element) => element.textContent.trim());
const dialog = (): HTMLElement | null => document.querySelector('[data-component="PictureDialog"]');
const deleteButton = (): HTMLButtonElement | null => document.querySelector('[data-testid="pictures.delete"]');
async function openFirst(): Promise<void> {
  await open();
  const [first] = pictures();
  if (first !== undefined) click(first);
  await settle();
}
async function choose(files: readonly File[]): Promise<void> {
  const input = document.querySelector<HTMLInputElement>('[data-testid="pictures.add"]');
  if (input === null) throw new Error("no input");
  Object.defineProperty(input, "files", { value: files, configurable: true });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
}

it("lists the pictures with their names, and the next ones after the last", async () => {
  await open();
  expect(names()).toEqual(["dog.png", "Picture without a name"]);
  click(byText("See more"));
  await settle();
  expect(names()).toEqual(["dog.png", "Picture without a name", "cat.png"]);
  expect(() => byText("See more")).toThrow();
});

it("says when there are none", async () => {
  answers[LIST] = [200, { images: [], has_more: false }];
  await open();
  expect(document.body.textContent).toContain("You don’t have any pictures yet");
  expect(document.querySelector('[data-testid="pictures.search"]')).toBeNull();
});

it("searches, and says when nothing matches", async () => {
  answers[`${LIST}?q=cow`] = [200, { images: [], has_more: false }];
  await open();
  const input = document.querySelector<HTMLInputElement>('[data-testid="pictures.search"]');
  if (input === null) throw new Error("no search");
  input.value = "cow";
  input.form?.requestSubmit();
  await settle();
  expect(pictures()).toHaveLength(0);
  expect(document.body.textContent).toContain("None of your pictures match that search.");
});

it("offers another try when the pictures can't be loaded", async () => {
  answers[LIST] = [500, {}];
  await open();
  expect(pictures()).toHaveLength(0);
  answers[LIST] = [200, { images: [picture(1, "dog.png")], has_more: false }];
  click(byText("Try again"));
  await settle();
  expect(names()).toEqual(["dog.png"]);
});

it("adds each picture under its name, and tells which file it couldn't add", async () => {
  mocks.upload.mockImplementation((_size: string, { name }: File) => Promise.resolve(name === "b.png" ? { ok: false, error: "Other" } : { ok: true, value: uuid(9) }));
  const large = new File(["x"], "d.png", { type: "image/png" });
  Object.defineProperty(large, "size", { value: 21 * 1024 * 1024 });
  setLimits({ pictureMb: 20 });
  await open();
  expect(document.body.textContent).toContain("up to 20 MB each");
  await choose([new File(["x"], "a.png", { type: "image/png" }), new File(["x"], "b.png", { type: "image/png" }), new File(["x"], "c.pdf", { type: "application/pdf" }), large]);
  await settle();
  expect(mocks.upload.mock.calls.map(([size, file]) => [size, (file as File).name])).toEqual([
    ["Sticker", "a.png"],
    ["Sticker", "b.png"],
  ]);
  expect(mocks.toasts).toEqual([
    "error: We couldn’t add “c.pdf”. Check that it’s a JPG, PNG or GIF that opens on your computer, and try again.",
    "error: “d.png” is too large. A picture can have up to 20 MB.",
    "error: We couldn’t add “b.png”. Check that it’s a JPG, PNG or GIF that opens on your computer, and try again.",
    "success: Your picture is added.",
  ]);
  expect(requests(sent).filter((request) => request === LIST)).toHaveLength(2);
});

it("a picture that isn't used can be deleted, once that is confirmed", async () => {
  answers[`DELETE /v1/user/me/image/${uuid(1)}`] = [204];
  await openFirst();
  expect(dialog()?.textContent).toContain("isn’t used anywhere");
  mocks.confirms = false;
  deleteButton()?.click();
  await settle();
  expect(requests(sent).some((request) => request.startsWith("DELETE"))).toBe(false);
  mocks.confirms = true;
  deleteButton()?.click();
  await settle();
  expect(dialog()).toBeNull();
  expect(names()).toEqual(["Picture without a name"]);
  expect(mocks.toasts).toEqual(["success: The picture is deleted."]);
  await vi.waitFor(() => expect(document.activeElement).toBe(pictures()[0]));
});

it("a picture that is used has links to where, and can't be deleted", async () => {
  const use = (place: UserImageUse["place"], name = "Animals", isPublishedOnly = false): UserImageUse => ({ place, name, isPublishedOnly });
  const activity = { jigId: uuid(50), moduleId: uuid(51), kind: "Memory", index: 1 } as const;
  answers[usesOf(1)] = [
    200,
    {
      uses: [use({ activity }), use({ activity: { ...activity, index: 0, kind: "Cover" } }, " ", true), use({ circle: uuid(52) }, "Teachers"), use("profile", "")],
      usedByOthers: 2,
    },
  ];
  await openFirst();
  const links = [...(dialog()?.querySelectorAll("li a") ?? [])].map((link) => [link.textContent.trim(), link.getAttribute("href")]);
  expect(links).toEqual([
    ["Animals", `/asset/edit/jig/${uuid(50)}/${uuid(51)}`],
    ["Untitled", `/asset/edit/jig/${uuid(50)}`],
    ["Teachers", `/community/circles/${uuid(52)}`],
    ["Your profile", "/user/settings"],
  ]);
  expect(dialog()?.textContent).toContain("2. Memory Game");
  expect(dialog()?.textContent).toContain("In the published version");
  expect(dialog()?.textContent).toContain("Also used in 2 places by other people");
  expect(deleteButton()?.disabled).toBe(true);
});

it("without an answer about the uses there is nothing to delete with", async () => {
  answers[usesOf(1)] = [500, {}];
  await openFirst();
  expect(deleteButton()).toBeNull();
  answers[usesOf(1)] = [200, NOWHERE];
  click(byText("Try again"));
  await settle();
  expect(deleteButton()?.disabled).toBe(false);
});

it("a picture that got used in the meantime stays, and shows where", async () => {
  answers[`DELETE /v1/user/me/image/${uuid(1)}`] = [409, {}];
  await openFirst();
  answers[usesOf(1)] = [200, { uses: [], usedByOthers: 1 }];
  deleteButton()?.click();
  await settle();
  expect(mocks.toasts).toEqual(["error: This picture is used now, so it can’t be deleted."]);
  expect(dialog()?.textContent).toContain("Used in 1 place by other people");
  expect(names()).toHaveLength(2);
});
