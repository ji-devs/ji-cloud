import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, component, get, hasComponent, mount, unmountAll } from "../../ui/overlay/testing";
import { EditImage } from "./edit-image";
import { button, settle, uuid } from "./testing";

vi.mock("../../lib/image-upload", () => ({ uploadUserImage: (size: string, file: File) => Promise.resolve({ ok: true, value: `${size} ${file.name}` }) }));
vi.mock("../../ui/file-input/file-input", () => ({ FileInput: (props: { onChange: (file: File) => void }) => <u onClick={() => props.onChange(new File([], "moon.png"))} /> }));

beforeEach(() => {
  URL.createObjectURL = () => "blob:moon";
});
afterEach(unmountAll);

const isOff = (): boolean | undefined => button("Save").querySelector("button")?.disabled;

it.each([
  ["member", false],
  ["circle", true],
] as const)("the picture of a %s deleted: Save is off %s; another is uploaded and saved", async (of, off) => {
  const onSave = vi.fn();
  mount(() => <EditImage of={of} imageId={uuid(90)} onSave={onSave} onClose={vi.fn()} />);
  expect(hasComponent("ProfileImage")).toBe(true);
  click(button("Delete"));
  expect(isOff()).toBe(off);
  click(get("u", HTMLElement));
  expect(get("img[src^='blob:']", HTMLImageElement).getAttribute("src")).toBe("blob:moon");
  click(button("Save"));
  await settle();
  expect(onSave.mock.calls).toEqual([["UserProfile moon.png"]]);
});

it("saves the same picture without an upload, and none", async () => {
  const onSave = vi.fn();
  const onClose = vi.fn();
  mount(() => <EditImage of="member" imageId={uuid(90)} onSave={onSave} onClose={onClose} />);
  click(button("Save"));
  await settle();
  click(button("Delete"));
  click(button("Save"));
  await settle();
  expect(onSave.mock.calls).toEqual([[uuid(90)], [null]]);
  click(component("FaButton"));
  expect(onClose).toHaveBeenCalledOnce();
});
