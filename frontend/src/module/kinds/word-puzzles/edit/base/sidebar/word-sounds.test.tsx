// The sounds of one word after another, through the audio input and with a microphone that is not there.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { uploadAudio } from "../../../../../../lib/audio-upload";
import { get, mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { createTestBase } from "../testing";
import { Content } from "./content";

vi.mock("../../../../../../lib/audio-upload");
vi.mock("../../../../../systems/audio-input/recorder", () => ({
  createAudioRecorder: () => ({
    start: () => Promise.resolve(),
    stop: () => Promise.resolve(new File(["mp3"], "", { type: "audio/mpeg" })),
    close: () => undefined,
  }),
}));

beforeEach(() => {
  stubBrowser();
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

const settle = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve));
  flush();
};
const press = async (selector: string): Promise<void> => {
  get(selector, HTMLElement).click();
  flush();
  await settle();
};
const ACTION = '[data-slot="main-action"] button';
const action = (): string | null => get(ACTION, HTMLElement).textContent;

it("a word is recorded while the sound of the one before is still uploading", async () => {
  const uploads: ((id: string) => void)[] = [];
  vi.mocked(uploadAudio).mockImplementation(() => new Promise((resolve) => uploads.push((id) => resolve({ ok: true, value: id }))));
  const { base, last } = createTestBase();
  mount(() => <Content base={base} />);
  await press('[aria-label="Sound for word 1"]');
  await press(ACTION);
  expect(action()).toBe("Stop");
  await press(ACTION);
  await press('[aria-label="Sound for word 2"]');
  expect(document.querySelectorAll('[data-component="AudioInput"]')).toHaveLength(1);
  await press(ACTION);
  expect(action()).toBe("Stop");
  uploads[0]?.("11111111-2222-4333-8444-555555555555");
  await settle();
  expect(last()?.words[0]?.audio?.id).toBe("11111111-2222-4333-8444-555555555555");
  expect(action()).toBe("Stop");
  await press(ACTION);
  uploads[1]?.("21111111-2222-4333-8444-555555555555");
  await settle();
  expect(last()?.words.slice(0, 2).map(({ audio }) => audio?.id.slice(0, 2))).toEqual(["11", "21"]);
});

it("a sound that is uploaded late goes to its own word, also when one above it was removed", async () => {
  let uploaded = (): void => undefined;
  vi.mocked(uploadAudio).mockImplementation(() => new Promise((resolve) => (uploaded = () => resolve({ ok: true, value: "11111111-2222-4333-8444-555555555555" }))));
  const { base, last } = createTestBase();
  const word = base.words.get()[1];
  mount(() => <Content base={base} />);
  await press('[aria-label="Sound for word 2"]');
  await press(ACTION);
  await press(ACTION);
  await press(`[aria-label="Remove ${base.words.get()[0]?.text ?? ""}"]`);
  uploaded();
  await settle();
  expect(last()?.words.filter(({ audio }) => audio !== null).map(({ id }) => id)).toEqual([word?.id]);
});

it("a word's recording is kept when one goes to the next word without pressing Stop", async () => {
  const uploads: ((id: string) => void)[] = [];
  vi.mocked(uploadAudio).mockImplementation(() => new Promise((resolve) => uploads.push((id) => resolve({ ok: true, value: id }))));
  const { base, last } = createTestBase();
  mount(() => <Content base={base} />);
  await press('[aria-label="Sound for word 1"]');
  await press(ACTION);
  await press('[aria-label="Sound for word 2"]');
  await press(ACTION);
  expect(action()).toBe("Stop");
  uploads[0]?.("11111111-2222-4333-8444-555555555555");
  await settle();
  expect(last()?.words.slice(0, 2).map(({ audio }) => audio?.id.slice(0, 2))).toEqual(["11", undefined]);
  expect(action()).toBe("Stop");
});
