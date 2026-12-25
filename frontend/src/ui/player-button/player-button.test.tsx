import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, component, mount, unmountAll } from "../overlay/testing";
import { AudioPlayerButton } from "./player-button";

const mock = vi.hoisted(() => ({ drop: vi.fn(), playOnEnded: vi.fn() }));
vi.mock("../../lib/audio/index", () => ({ audioMixer: { playOnEnded: mock.playOnEnded }, audioPathLib: () => "path" }));

beforeEach(() => {
  vi.clearAllMocks();
  mock.playOnEnded.mockReturnValue({ drop: mock.drop });
});
afterEach(unmountAll);

const audio = { id: "a", lib: "User" } as const;

it("plays, and returns the player on stop and on the end; a removed button lets its sound play to the end", () => {
  const { dispose } = mount(() => <AudioPlayerButton audio={audio} />);
  click(component("ButtonIcon"));
  expect(mock.playOnEnded).toHaveBeenCalledWith("path", false, expect.any(Function));
  click(component("ButtonIcon"));
  expect(mock.drop).toHaveBeenCalledTimes(1);
  click(component("ButtonIcon"));
  mock.playOnEnded.mock.lastCall?.[2]();
  flush();
  expect(mock.drop).toHaveBeenCalledTimes(2);
  click(component("ButtonIcon"));
  dispose();
  expect(mock.drop).toHaveBeenCalledTimes(2);
  mock.playOnEnded.mock.lastCall?.[2]();
  expect(mock.drop).toHaveBeenCalledTimes(3);
});
