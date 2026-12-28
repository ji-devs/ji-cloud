import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import type { Audio } from "../../../contract/index";
import { uploadAudio } from "../../../lib/audio-upload";
import { createMutable } from "../../../lib/mutable";
import { stubBrowser } from "../../../ui/overlay/testing";
import { AudioInput } from "./audio-input";
import { chooseMethod, createAudioInput, type AudioInputOptions } from "./state";

vi.mock("../../../lib/audio-upload");
const recorder = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), close: vi.fn() }));
vi.mock("./recorder", () => ({ createAudioRecorder: () => recorder }));

const audio: Audio = { id: "11111111-2222-4333-8444-555555555555", lib: "User" };
const onAdd = vi.fn();
const onDelete = vi.fn();

let dispose: (() => void) | undefined;
afterEach(() => {
  // The choice outlives an input.
  chooseMethod(createAudioInput({}), "Record");
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  vi.resetAllMocks();
  vi.useRealTimers();
});

function mount(initial: Audio | null, options: AudioInputOptions = {}) {
  const ext = createMutable<Audio | null>(initial);
  const state = createAudioInput({ extAudio: ext.signal, onAdd, onDelete, ...options });
  const container = document.body.appendChild(document.createElement("div"));
  container.id = "root";
  stubBrowser();
  dispose = render(() => <AudioInput state={state} />, container);
  flush();
  return { state, ext };
}
function one(selector: string): HTMLElement {
  const found = document.querySelectorAll<HTMLElement>(selector);
  if (found.length !== 1 || found[0] === undefined) throw new Error(`${found.length} of ${selector}`);
  return found[0];
}
const mode = (): string | undefined => one('[data-component="AudioInput"]').dataset["mode"];
const action = (): string => one('[data-slot="main-action"] button').textContent ?? "";
const press = (selector: string): void => {
  one(selector).click();
  flush();
};
const settle = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve));
  flush();
};
const isDeleteShown = (): boolean => one('[data-slot="delete"]').style.display !== "none";

it("follows the caller's audio, and plays and stops it", () => {
  const { ext } = mount(audio);
  expect([mode(), action(), isDeleteShown()]).toEqual(["success", "Play", true]);
  press('[data-slot="main-action"] button');
  expect([mode(), action()]).toEqual(["done", "Stop"]);
  expect(one("audio").getAttribute("src")).toMatch(new RegExp(`/media/user/${audio.id}/audio\\.mp3$`));
  one("audio").dispatchEvent(new Event("ended"));
  flush();
  expect(mode()).toBe("success");
  press('[data-slot="main-action"] button');
  // Any change of the caller's value stops the playback, also with the same audio.
  ext.set({ ...audio });
  flush();
  expect(mode()).toBe("success");
  ext.set(null);
  flush();
  expect([mode(), action(), isDeleteShown()]).toEqual(["default", "Record", false]);
  expect(onDelete).not.toHaveBeenCalled();
});

it("asks before the other method replaces the audio, and Add audio opens the file chooser", async () => {
  mount(audio);
  const dialogButton = (text: string): HTMLElement => {
    const found = [...one("dialog").querySelectorAll("button")].find((button) => button.textContent === text);
    if (found === undefined) throw new Error(text);
    return found;
  };
  const isChecked = (value: string): boolean => one(`input[value="${value}"]`).matches(":checked");
  press('input[value="upload"]');
  expect(one("dialog").textContent).toContain("Uploading a file replaces the audio you have now.");
  dialogButton("Cancel").click();
  await settle();
  expect(onDelete).not.toHaveBeenCalled();
  expect([mode(), isChecked("record"), document.querySelector("dialog")]).toEqual(["success", true, null]);
  press('input[value="upload"]');
  dialogButton("Continue").click();
  await settle();
  expect(onDelete).toHaveBeenCalledTimes(1);
  expect([mode(), action(), isChecked("upload")]).toEqual(["default", "Add audio", true]);
  expect(one('[data-component="FileInput"]').dataset["slot"]).toBe("main-content");
  const opened = vi.fn((event: Event) => event.preventDefault());
  one('input[type="file"]').addEventListener("click", opened);
  press('[data-slot="main-action"] button');
  expect(opened).toHaveBeenCalledTimes(1);
  expect(action()).toBe("Add audio");
  // An editor that makes a new input for the removed audio keeps the choice.
  dispose?.();
  mount(null);
  expect([action(), isChecked("upload")]).toEqual(["Add audio", true]);
  press('input[value="record"]');
});

it("changes the method at once when there is no audio to lose", () => {
  mount(null);
  press('input[value="upload"]');
  expect([action(), document.querySelector("dialog")]).toEqual(["Add audio", null]);
  press('input[value="record"]');
  expect(action()).toBe("Record");
});

it("deletes with one call", () => {
  mount(audio);
  press('[data-slot="delete"] button');
  expect(onDelete).toHaveBeenCalledTimes(1);
  expect(mode()).toBe("default");
});

it("shows the upload's progress and cancels it", async () => {
  vi.useFakeTimers();
  vi.mocked(uploadAudio).mockImplementation((_, signal) => new Promise((resolve) => signal?.addEventListener("abort", () => resolve({ ok: false, error: "Aborted" }))));
  mount(null);
  press('input[value="upload"]');
  const input = one('input[type="file"]');
  Object.defineProperty(input, "files", { value: [new File(["x"], "a.mp3", { type: "audio/mpeg" })] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect([mode(), action()]).toEqual(["active", "Cancel"]);
  expect(one('[data-slot="progress-label"]').textContent).toBe("Uploading... please wait.");
  const bar = one('[data-component="ProgressBar"]');
  expect(bar.dataset["progress"]).toBe("0");
  vi.advanceTimersByTime(500);
  flush();
  expect(bar.dataset["progress"]).toBe("8");
  press('[data-slot="main-action"] button');
  await vi.advanceTimersByTimeAsync(0);
  flush();
  expect([mode(), action()]).toEqual(["default", "Add audio"]);
  expect(onAdd).not.toHaveBeenCalled();
});

it("the buttons and the add method act also when something inside them stops the event", () => {
  mount(audio);
  const stopInside = (selector: string, type: string): void => one(selector).addEventListener(type, (event) => event.stopPropagation());
  stopInside('[data-slot="main-action"] button', "click");
  press('[data-slot="main-action"] button');
  expect(mode()).toBe("done");
  stopInside('[data-slot="delete"] button', "click");
  press('[data-slot="delete"] button');
  expect(onDelete).toHaveBeenCalledTimes(1);
  stopInside('input[value="upload"]', "change");
  press('input[value="upload"]');
  expect(action()).toBe("Add audio");
});

const NO_MICROPHONE = "Couldn't use the microphone. Check that your browser allows it for this site.";
const pressAction = async (): Promise<void> => {
  press('[data-slot="main-action"] button');
  await new Promise((resolve) => setTimeout(resolve));
  flush();
};

it("a microphone that cannot be used is told to the caller, and Record can be pressed again", async () => {
  recorder.start.mockRejectedValueOnce(new DOMException("denied", "NotAllowedError")).mockResolvedValueOnce(undefined);
  const onNoMicrophone = vi.fn();
  mount(null, { onNoMicrophone });
  await pressAction();
  expect(onNoMicrophone.mock.calls).toEqual([[NO_MICROPHONE]]);
  expect(document.body.textContent).not.toContain(NO_MICROPHONE);
  expect([mode(), action()]).toEqual(["default", "Record"]);
  await pressAction();
  expect([mode(), action()]).toEqual(["active", "Stop"]);
});

it("a recording is uploaded; one that cannot be ended goes back to Record without a word", async () => {
  recorder.start.mockResolvedValue(undefined);
  recorder.stop.mockRejectedValueOnce(new Error("no worker"));
  const onNoMicrophone = vi.fn();
  mount(null, { onNoMicrophone });
  await pressAction();
  await pressAction();
  expect([mode(), action()]).toEqual(["default", "Record"]);
  for (const callback of [uploadAudio, onNoMicrophone, onAdd, onDelete]) expect(callback).not.toHaveBeenCalled();

  const file = new File(["mp3"], "", { type: "audio/mpeg" });
  recorder.stop.mockResolvedValue(file);
  vi.mocked(uploadAudio).mockResolvedValue({ ok: true, value: audio.id });
  await pressAction();
  await pressAction();
  expect(vi.mocked(uploadAudio).mock.calls[0]?.[0]).toBe(file);
  expect(onAdd).toHaveBeenCalledWith(audio);
  expect(mode()).toBe("success");
});

// Last: the toasts are mounted in the body once.
it("without a caller's own message a toast says it", async () => {
  recorder.start.mockRejectedValue(new Error("no device"));
  mount(null);
  await pressAction();
  expect(document.body.textContent).toContain(NO_MICROPHONE);
});

it("keeps the choice of one apart from the choice of another on the same page", () => {
  const container = document.body.appendChild(document.createElement("div"));
  stubBrowser();
  const [first, second] = [createAudioInput({ onAdd, onDelete }), createAudioInput({ onAdd, onDelete })];
  dispose = render(
    () => (
      <>
        <AudioInput state={first} />
        <AudioInput state={second} isCompact />
      </>
    ),
    container,
  );
  flush();
  const inputs = [...document.querySelectorAll<HTMLElement>('[data-component="AudioInput"]')];
  expect(inputs.map((input) => input.dataset["compact"])).toEqual(["false", "true"]);
  const radios = inputs.map((input) => [...input.querySelectorAll<HTMLInputElement>('input[type="radio"]')]);
  expect(radios.map((pair) => pair.map(({ checked }) => checked))).toEqual([[true, false], [true, false]]);
  expect(radios.map((pair) => new Set(pair.map(({ name }) => name)).size)).toEqual([1, 1]);
  expect(radios[0]?.[0]?.name).not.toBe(radios[1]?.[0]?.name);
});
