import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Audio, Result } from "../../../../contract/index";
import { button, fakeApi, find, press, queryAll, stubKidsBrowser } from "../../testing";
import { alertText, chooseActivity, closeStudios, openNew, RECORDING, type Opened } from "../testing";
import type { Refusal } from "../../kidzone/api";

const mocks = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), close: vi.fn(), made: vi.fn(), upload: vi.fn() }));
vi.mock("../../../../module/systems/audio-input/recorder", () => ({
  createAudioRecorder: () => {
    mocks.made();
    return { start: mocks.start, stop: mocks.stop, close: mocks.close };
  },
}));
vi.mock("../../kidzone/api", async (original) => ({ ...(await original<typeof import("../../kidzone/api")>()), uploadRecording: mocks.upload }));

const FILE = new File(["1"], "", { type: "audio/mpeg" });
let cancel: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.useFakeTimers();
  ({ cancel } = stubKidsBrowser());
  fakeApi();
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.start.mockResolvedValue(undefined);
  mocks.stop.mockResolvedValue(FILE);
  mocks.upload.mockResolvedValue({ ok: true, value: RECORDING });
});
afterEach(() => {
  closeStudios();
  vi.useRealTimers();
});

async function pass(ms = 0): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  flush();
}
const group = (): HTMLElement => find('[role="group"][aria-label^="Recording for"]');
const inGroup = (): string[] => [...group().querySelectorAll("button, p")].map((element) => element.textContent.trim());

function openPoster(age: "upToSix" | "sevenToNine" = "sevenToNine"): Opened {
  const opened = openNew(age);
  chooseActivity("Talking Poster");
  return opened;
}

async function record(): Promise<void> {
  press("Record");
  await pass();
  press("Stop");
  await pass();
}

it("records, plays and deletes", async () => {
  const { studio } = openPoster();
  expect(group().getAttribute("aria-label")).toBe("Recording for the poster");
  cancel.mockClear();
  press("Record");
  expect(cancel).toHaveBeenCalledOnce();
  expect(find('[role="status"]').textContent).toBe("Getting the microphone…");
  await pass();
  expect(inGroup()).toEqual(["Stop", "Recording… 0 of 60 seconds"]);
  await pass(2000);
  expect(inGroup()[1]).toBe("Recording… 2 of 60 seconds");
  press("Stop");
  expect(inGroup()).toEqual(["Saving…"]);
  await pass();
  expect(mocks.upload).toHaveBeenCalledExactlyOnceWith(FILE);
  expect(inGroup()).toEqual(["Listen", "Record again", "Delete recording"]);
  expect(studio.changed.get()).toBe(true);
  press("Listen");
  expect(find<HTMLAudioElement>("audio").getAttribute("src")).toContain(RECORDING.id);
  expect(find<HTMLAudioElement>("audio").autoplay).toBe(true);
  find("audio").dispatchEvent(new Event("ended"));
  flush();
  expect(document.querySelector("audio")).toBeNull();
  press("Listen");
  press("Stop");
  expect(document.querySelector("audio")).toBeNull();
  press("Delete recording");
  expect(inGroup()).toEqual(["Record"]);
  await pass(120_000);
  expect(mocks.upload).toHaveBeenCalledOnce();
});

it("stops by itself after 60 seconds", async () => {
  openPoster();
  press("Record");
  await pass();
  await pass(59_000);
  expect(inGroup()[1]).toBe("Recording… 59 of 60 seconds");
  expect(mocks.stop).not.toHaveBeenCalled();
  await pass(1000);
  expect(mocks.stop).toHaveBeenCalledOnce();
  expect(inGroup()).toEqual(["Listen", "Record again", "Delete recording"]);
});

it("turns off what would lose the recording", async () => {
  openPoster();
  press("Record");
  expect([button("Back").disabled, button("Next").disabled]).toEqual([true, true]);
  await pass();
  expect(button("Back").disabled).toBe(true);
  press("Stop");
  expect(button("Back").disabled).toBe(true);
  await pass();
  expect(button("Back").disabled).toBe(false);
});

it("says when there is no microphone", async () => {
  mocks.start.mockRejectedValue(new DOMException("denied", "NotAllowedError"));
  const { studio } = openPoster();
  press("Record");
  await pass();
  expect(alertText()).toBe("Jigzi can’t hear you. Let it use the microphone, or ask your teacher for help.");
  expect(inGroup()).toEqual(["Record"]);
  expect(button("Back").disabled).toBe(false);
  expect(studio.changed.get()).toBe(false);
});

it.each<readonly [string, () => void]>([
  ["the file is not there", () => mocks.stop.mockRejectedValue(new Error("no file"))],
  ["the upload is refused", () => mocks.upload.mockResolvedValue({ ok: false, error: "Wrong" } satisfies Result<Audio, Refusal>)],
])("keeps the earlier recording when %s", async (_name, fail) => {
  openPoster();
  await record();
  fail();
  press("Record again");
  await pass();
  press("Stop");
  await pass();
  expect(alertText()).toBe("Your recording wasn’t saved. Check the internet and record it again.");
  expect(inGroup()).toEqual(["Listen", "Record again", "Delete recording"]);
});

it("says when a recording cannot play", async () => {
  openPoster();
  await record();
  press("Listen");
  find("audio").dispatchEvent(new Event("error"));
  flush();
  expect(alertText()).toBe("Your recording can’t play right now. Try again soon.");
  expect(inGroup()[0]).toBe("Listen");
});

it("lets up to 6 delete only a recording that is not needed", async () => {
  const { studio } = openPoster("upToSix");
  await record();
  expect(inGroup()).toEqual(["Listen", "Record again"]);
  studio.step.set("Say");
  flush();
  await record();
  expect(inGroup()).toEqual(["Listen", "Record again", "Delete recording"]);
});

it("stops playing when its row is made anew", async () => {
  openNew();
  chooseActivity("Answer This");
  await record();
  press("Listen");
  expect(queryAll("audio")).toHaveLength(1);
  press("Add a question");
  expect(queryAll("audio")).toHaveLength(0);
});

it("plays one recording at a time, and none while another one is made", async () => {
  openNew();
  chooseActivity("Answer This");
  await record();
  press("Listen");
  press("Add a question");
  queryAll("button").filter(({ textContent }) => textContent.trim() === "Record").at(-1)?.click();
  await pass();
  expect(button("Listen").disabled).toBe(true);
  expect(queryAll("audio")).toHaveLength(0);
});

it("closes the microphone when the student leaves, not before", async () => {
  const { leave } = openPoster();
  await record();
  // The clock of the recording looks once a second whether it was stopped, and holds the studio until then
  await pass(1000);
  expect(mocks.made).toHaveBeenCalledOnce();
  expect(mocks.close).not.toHaveBeenCalled();
  leave();
  expect(mocks.close).toHaveBeenCalledOnce();
});

it("lets go of the microphone when the student leaves while recording", async () => {
  const { leave } = openPoster();
  press("Record");
  await pass();
  leave();
  expect(mocks.close).toHaveBeenCalledOnce();
  await pass(61_000);
  expect(mocks.upload).not.toHaveBeenCalled();
});
