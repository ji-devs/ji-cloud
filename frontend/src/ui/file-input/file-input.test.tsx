import { flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BYTES_IN_MB, setLimits } from "../../lib/limits";
import { click, component, get, hasComponent, mount, unmountAll } from "../overlay/testing";
import { FileInput, STR_WRONG_FILE_TYPE } from "./file-input";
import { validateAccepts } from "./validate-accepts";

const STR_FILE_TOO_LARGE = "Maximum file size: 2 MB.";

afterEach(unmountAll);

function pick(file: File): void {
  const input = get("input", HTMLInputElement);
  Object.defineProperty(input, "files", { configurable: true, value: [file] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
}

describe("validateAccepts", () => {
  it.each([
    ["image/*", "image/png", true],
    ["image/*", "audio/mp3", false],
    ["image/*, application/pdf", "application/pdf", true],
    ["image/*", "x-image/png", true],
    ["", "anything/at-all", true],
    ["", "", true],
    ["image/*", "", false],
  ])("%s, %s: %s", (accepts, mime, expected) => {
    expect(validateAccepts(accepts, mime)).toBe(expected);
  });
});

it("reports a valid file, shows its name and removes it", () => {
  const onChange = vi.fn();
  mount(() => <FileInput accept="text/*" onChange={onChange} />);
  const file = new File(["x"], "notes.txt", { type: "text/plain" });
  pick(file);
  expect(onChange).toHaveBeenLastCalledWith(file);
  expect(component("FileInput").textContent).toContain("notes.txt");
  click(component("FaButton"));
  expect(onChange).toHaveBeenLastCalledWith(undefined);
  expect(hasComponent("FaButton")).toBe(false);
});

it("removes the earlier file for one that is too large and of the wrong type, and shows both errors", () => {
  const onChange = vi.fn();
  setLimits({ uploadBoxMb: 2 });
  mount(() => <FileInput value={new File(["x"], "old.txt")} accept="image/*" onChange={onChange} />);
  pick(new File([new Uint8Array(2 * BYTES_IN_MB + 1)], "a.txt", { type: "text/plain" }));
  expect(onChange.mock.calls).toEqual([[undefined]]);
  const { textContent } = component("FileInput");
  expect(textContent).toContain(STR_FILE_TOO_LARGE);
  expect(textContent).toContain(STR_WRONG_FILE_TYPE);
  expect(textContent).toContain("Upload or drag");
  const field = component("InputFile");
  expect(field.style.border).toContain("--red-alert");
  click(field);
  expect(component("FileInput").textContent).not.toContain(STR_FILE_TOO_LARGE);
  expect(component("FileInput").textContent).toContain("Stretches to fit. Max 2 MB.");
});
