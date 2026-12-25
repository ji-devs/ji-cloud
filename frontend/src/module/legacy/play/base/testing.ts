// Helpers of the unit tests of the Legacy player: a slide, a base, the sounds and the messages.
// Consumers: the tests of module/legacy/play. Cases: none of its own.
import { flush } from "solid-js";
import { vi } from "vitest";
import type { Activity, Hotspot, LegacyDesignSticker, LegacyModuleData, Slide } from "../../../../contract/index";
import { audioMixer, type AudioHandle } from "../../../../lib/audio";
import { MATRIX_IDENTITY, type Matrix4 } from "../../../../lib/math/mat4";
import { createMutable } from "../../../../lib/mutable";
import { legacyCdnUrl } from "../../../../lib/path";
import type { ModulePlayPhase } from "../../../shell/play/entry/state";
import { MODULE, STABLE } from "../../../shell/play/testing";
import { createBaseWith, markShown, type Base, type BaseArgs } from "./state";

/** The media folder of the slide that argsWith names. */
export const MEDIA = legacyCdnUrl("game/media/slides/s-1");

export function sticker(overrides: Partial<LegacyDesignSticker> = {}): LegacyDesignSticker {
  return { filename: "s.png", transform_matrix: [...MATRIX_IDENTITY], hide: false, kind: "image", ...overrides };
}

export function slideWith(activity?: Activity, stickers: LegacyDesignSticker[] = []): Slide {
  return { image_full: "full.png", design: { bgs: ["bg.png"], stickers }, ...(activity === undefined ? {} : { activity }) };
}

/** Moves by fractions of the stage. */
export function moved(x: number, y: number): [...Matrix4] {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, 0, 1];
}

/** A rectangle of the stage as a path, which every activity can draw and measure. */
export function area(left: number, top: number, right: number, bottom: number): Hotspot {
  return {
    shape: {
      Path: [
        [left, top],
        [right, top],
        [right, bottom],
        [left, bottom],
      ],
    },
  };
}

export function argsWith(raw: LegacyModuleData = { game_id: "game", slide_id: "s-1" }): BaseArgs {
  return { moduleId: MODULE, stableModuleId: STABLE, playPhase: createMutable<ModulePlayPhase>("PreStart"), raw };
}

export function baseWith(slide: Slide, makeWorker: () => Worker = () => { throw new Error("no worker here"); }): Base {
  return createBaseWith(argsWith(), slide, makeWorker);
}

/** Every picture is here at once; gives the addresses that were asked for. */
export function stubPictures(): string[] {
  const asked: string[] = [];
  vi.stubGlobal("Image", class {
    onload: (() => void) | undefined;
    set src(url: string) {
      asked.push(url.replace(/^.*\//, ""));
      queueMicrotask(() => this.onload?.());
    }
  });
  return asked;
}

/** The start of the activity, as the player's start button does it; a base without one fails the test. */
export function startPlay(base: Base): void {
  if (base.play === undefined) throw new Error("this base has nothing to start");
  if (!base.isShown) markShown(base);
  base.play();
}

export interface Sound {
  readonly file: string;
  readonly isLoop: boolean;
  isDropped: boolean;
  /** The sound plays to its end; nothing for one that was cut. */
  end(): void;
}

/** Every sound that started, by the last part of its URL. The test file mocks lib/audio with { spy: true }. */
export function listenToSounds(): Sound[] {
  const sounds: Sound[] = [];
  const start = ({ url }: { readonly url: string }, isLoop: boolean, onEnded?: () => void): AudioHandle => {
    const sound: Sound = {
      file: url.replace(`${MEDIA}/`, ""),
      isLoop,
      isDropped: false,
      end: () => {
        if (!sound.isDropped) onEnded?.();
        flush();
      },
    };
    sounds.push(sound);
    return { id: "", play: vi.fn(), pause: vi.fn(), drop: () => (sound.isDropped = true) };
  };
  vi.mocked(audioMixer.play).mockImplementation(start);
  vi.mocked(audioMixer.playOnEnded).mockImplementation(start);
  vi.mocked(audioMixer.getRandomPositive).mockReturnValue("ting");
  vi.mocked(audioMixer.getRandomNegative).mockReturnValue("buzz");
  return sounds;
}

/** What the player told the JIG player, without the envelope. */
export function listenToMessages(): unknown[] {
  const messages: unknown[] = [];
  vi.spyOn(window.parent, "postMessage").mockImplementation((message: unknown) => {
    messages.push(typeof message === "object" && message !== null ? Reflect.get(message, "data") : message);
  });
  return messages;
}

export function byTestId<T extends Element>(testId: string, type: new () => T): T[] {
  return [...document.querySelectorAll(`[data-testid="${testId}"]`)].map((element) => {
    if (!(element instanceof type)) throw new Error(`${testId} is no ${type.name}`);
    return element;
  });
}

export function clickAt(element: Element | undefined, x = 0, y = 0): void {
  if (element === undefined) throw new Error("nothing to click");
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, clientX: x, clientY: y }));
  flush();
}
