import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import type { ModuleAssist } from "../../../../contract/index";
import { uploadAudio } from "../../../../lib/audio-upload";
import { createMutable } from "../../../../lib/mutable";
import { InstructionsEditor, MAX_INSTRUCTION_TEXT_LEN } from "./editor";
import { createInstructionsEditor, type InstructionsType } from "./state";

vi.mock("../../../../lib/audio-upload");

const save = vi.fn();
let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  vi.resetAllMocks();
});

function mount(initial: ModuleAssist, type: InstructionsType = "Instructions") {
  const instructions = createMutable(initial);
  const state = createInstructionsEditor(instructions, { save }, type);
  const container = document.body.appendChild(document.createElement("div"));
  dispose = render(() => <InstructionsEditor state={state} />, container);
  flush();
  const textarea = container.querySelector("textarea");
  if (textarea === null) throw new Error("no textarea");
  const label = (): string => container.querySelector('[data-component="InputWrapper"] label > span')?.textContent ?? "";
  const enter = (text: string, event: "input" | "change"): void => {
    textarea.value = text;
    textarea.dispatchEvent(new Event(event, { bubbles: true }));
    flush();
  };
  return { container, instructions, textarea, label, enter };
}

it("saves every input without an undo step and a change with one", () => {
  const { textarea, label, enter } = mount({ text: "ab", audio: null });
  expect([textarea.value, label(), textarea.placeholder]).toEqual(["ab", "Written instructions (2/250)", "Type instructions"]);
  enter("abc", "input");
  enter("abc", "change");
  expect(save.mock.calls).toEqual([[{ text: "abc", audio: null }, false], [{ text: "abc", audio: null }, true]]);
  expect(label()).toBe("Written instructions (3/250)");
});

it("cuts the text at 250 grapheme clusters, here and in the field; an empty text is null", () => {
  const { textarea, label, enter } = mount({ text: null, audio: null }, "Feedback");
  expect(MAX_INSTRUCTION_TEXT_LEN).toBe(250);
  const family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";
  enter(family.repeat(260), "input");
  expect(textarea.value).toBe(family.repeat(250));
  expect(label()).toBe("Written feedback (250/250)");
  enter("", "change");
  expect(save.mock.lastCall).toEqual([{ text: null, audio: null }, true]);
});

it("an undo reaches the field only until the user has typed", () => {
  const { instructions, textarea, label, enter } = mount({ text: "one", audio: null });
  instructions.set({ text: "two", audio: null });
  flush();
  expect(textarea.value).toBe("two");
  enter("three", "input");
  instructions.set({ text: "two", audio: null });
  flush();
  expect(textarea.value).toBe("three");
  expect(label()).toBe("Written instructions (3/250)");
});

it("deleting the audio is saved with an undo step and keeps the text", () => {
  const audio = { id: "11111111-2222-4333-8444-555555555555", lib: "User" } as const;
  const { container, instructions } = mount({ text: "one", audio });
  container.querySelector<HTMLElement>('[data-slot="delete"] button')?.click();
  flush();
  expect(save.mock.calls).toEqual([[{ text: "one", audio: null }, true]]);
  expect(instructions.get()).toEqual({ text: "one", audio: null });
});

it("adding an audio is saved with an undo step and keeps the text", async () => {
  const id = "11111111-2222-4333-8444-555555555555";
  vi.mocked(uploadAudio).mockResolvedValue({ ok: true, value: id });
  const { container, instructions } = mount({ text: "one", audio: null });
  container.querySelector<HTMLElement>('input[value="upload"]')?.click();
  flush();
  const input = container.querySelector('input[type="file"]');
  if (input === null) throw new Error("no file input");
  Object.defineProperty(input, "files", { value: [new File(["x"], "a.mp3", { type: "audio/mpeg" })] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await vi.waitFor(() => expect(save).toHaveBeenCalled());
  const added = { text: "one", audio: { id, lib: "User" } };
  expect(save.mock.calls).toEqual([[added, true]]);
  expect(instructions.get()).toEqual(added);
});
