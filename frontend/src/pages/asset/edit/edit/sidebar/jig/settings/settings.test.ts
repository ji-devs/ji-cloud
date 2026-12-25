// The JIG settings popup: every change sends all settings at once, and one sound of a list plays at a time.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { audioPathBackground } from "../../../../../../../lib/audio/index";
import { createMutable } from "../../../../../../../lib/mutable";
import { editorWith, JIG, settle, stubServer, type Server } from "../../../testing";
import { createAudioPreview } from "./audio-preview";
import { createJigSettings, onBackgroundAudioChange, toggleFeedback, toggleSettingsPopup, updateJigSettings, type JigSettings } from "./state";

let server: Server;
beforeEach(() => {
  server = stubServer();
});
afterEach(settle);

const PATH = `PATCH /v1/jig/${JIG}`;

function open(isLoaded = true): JigSettings {
  const { jig, deps } = editorWith([]);
  return createJigSettings(jig, createMutable(isLoaded), deps.createLoader());
}

describe("saving", () => {
  it("sends all settings of the popup, and nothing else", async () => {
    const settings = open();
    settings.jig.direction.set("rtl");
    settings.jig.scoring.set(true);
    updateJigSettings(settings);
    await settle();
    expect(server.sent).toEqual([PATH]);
    expect(server.bodies).toEqual([
      {
        defaultPlayerSettings: { direction: "rtl", scoring: true, dragAssist: false },
        theme: settings.jig.theme.get(),
        audioBackground: null,
        audioEffects: { feedbackPositive: [], feedbackNegative: [] },
      },
    ]);
  });

  it("the settings are taken at the change, and a change gives up the save before it", async () => {
    server.hold(PATH, { status: 204 });
    const settings = open();
    onBackgroundAudioChange(settings, true, "funForKids");
    settings.jig.audioBackground.set(null);
    await settle();
    expect(server.bodies).toMatchObject([{ audioBackground: "funForKids" }]);
    toggleFeedback(settings, settings.jig.feedbackPositive, "ting");
    await settle();
    expect(server.aborted).toEqual([PATH]);
    expect(server.sent).toEqual([PATH, PATH]);
  });

  it("the background is one choice, the feedback sounds are many", async () => {
    const settings = open();
    onBackgroundAudioChange(settings, true, "funForKids");
    onBackgroundAudioChange(settings, true, "sunKissed");
    expect(settings.jig.audioBackground.get()).toBe("sunKissed");
    onBackgroundAudioChange(settings, false, "funForKids");
    expect(settings.jig.audioBackground.get()).toBeNull();
    const { feedbackPositive } = settings.jig;
    toggleFeedback(settings, feedbackPositive, "ting");
    toggleFeedback(settings, feedbackPositive, "yes");
    toggleFeedback(settings, feedbackPositive, "ting");
    expect([...feedbackPositive.get()]).toEqual(["yes"]);
    await settle();
    expect(server.sent).toEqual([PATH]);
  });
});

it("the gear opens the main page and closes whatever is open", () => {
  const settings = open();
  toggleSettingsPopup(settings);
  expect(settings.activePopup.get()).toEqual({ kind: "Main" });
  settings.activePopup.set({ kind: "Background" });
  toggleSettingsPopup(settings);
  expect(settings.activePopup.get()).toBeNull();
});

it("the gear does nothing before the JIG has arrived, when its settings are still the default ones", () => {
  const settings = open(false);
  toggleSettingsPopup(settings);
  expect(settings.activePopup.get()).toBeNull();
});

describe("listening to a sound", () => {
  it("starts the new one before it lets the old one go, and stops at the end or on a second click", () => {
    const log: string[] = [];
    const sound = audioPathBackground("jigzi1");
    let end = (): void => undefined;
    let count = 0;
    const preview = createAudioPreview({
      playOnEnded: (_path, _loop, onEnded) => {
        const id = (count += 1);
        log.push(`play ${id}`);
        end = onEnded;
        return { id: `${id}`, play: () => undefined, pause: () => undefined, drop: () => void log.push(`drop ${id}`) };
      },
    });
    preview.toggle(0, sound);
    preview.toggle(1, sound);
    expect(log).toEqual(["play 1", "play 2", "drop 1"]);
    expect(preview.index.get()).toBe(1);
    end();
    expect(preview.index.get()).toBeNull();
    preview.toggle(1, sound);
    preview.toggle(1, sound);
    expect(log.slice(3)).toEqual(["drop 2", "play 3", "drop 3"]);
    preview.stop();
    expect(log).toHaveLength(6);
  });
});
