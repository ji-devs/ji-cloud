// The rules of a dig, on the flat board and with a scene that only notes what it is told.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DigSiteContent } from "../../../../../contract/index";
import { artifact, contentOf, fakeRecordings, isBare, isHiding, RECORDING, squareWith } from "../testing";
import type { DigScene, SceneOptions } from "../scene/scene";
import { canBrush, collect, createGame, digAgain, dispose, listen, openSite, setPaused, setTool, start, strike, wipe, wipeSome, type Game, type GameEnv, type Square } from "./state";
import * as texts from "./texts";

const scenes = vi.hoisted(() => ({ createScene: vi.fn() }));
vi.mock("../scene/scene", () => scenes);

const games: Game[] = [];
const env = { onRound: vi.fn(), onCollect: vi.fn(), onChange: vi.fn(), onDone: vi.fn() } satisfies GameEnv;

/** What a scene is told, and the way to break it. */
function fakeScene(covered: readonly number[] = []) {
  const scene = {
    deal: vi.fn((..._: Parameters<DigScene["deal"]>): Promise<void> => Promise.resolve()),
    enter: vi.fn(() => Promise.resolve()),
    squareAt: vi.fn(() => undefined),
    boxOf: vi.fn(() => ({ x: 0, y: 0, width: 0, height: 0 })),
    cellsOf: vi.fn(() => new Set(covered)),
    setTool: vi.fn(),
    pointTo: vi.fn(),
    aimAt: vi.fn(),
    putAway: vi.fn(),
    strike: vi.fn(),
    sweep: vi.fn(),
    brush: vi.fn(),
    clean: vi.fn(),
    present: vi.fn(),
    turn: vi.fn(),
    hold: vi.fn(),
    collect: vi.fn(),
    setPaused: vi.fn(),
    dispose: vi.fn(),
  } satisfies DigScene;
  let lose = (): void => undefined;
  scenes.createScene.mockImplementation(({ onLost }: SceneOptions) => {
    lose = onLost;
    return Promise.resolve(scene);
  });
  return { scene, lose: () => lose() };
}

async function dig(change: Partial<DigSiteContent> = {}): Promise<Game> {
  const game = createGame(contentOf(change), env);
  games.push(game);
  await openSite(game, document.createElement("div"), () => undefined);
  await start(game);
  return game;
}

function open(game: Game, square: Square): void {
  setTool(game, "shovel");
  strike(game, square);
  strike(game, square);
}
function clean(game: Game, square: Square): void {
  setTool(game, "brush");
  for (let press = 0; press < 20 && square.look.get().state === "found"; press += 1) wipeSome(game, square);
}
/** Digs up an artifact, up to its card. */
function uncover(game: Game): Square {
  const square = squareWith(game.round.get(), isHiding);
  open(game, square);
  clean(game, square);
  vi.advanceTimersByTime(1000);
  return square;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  scenes.createScene.mockRejectedValue(new Error("no 3D here"));
});
afterEach(() => {
  for (const game of games.splice(0)) dispose(game);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it("hides as many artifacts as the teacher chose, never more than there are or fit", () => {
  const hiddenIn = (settings: Partial<DigSiteContent["play_settings"]>): number => {
    const content = contentOf();
    const { round } = createGame({ ...content, play_settings: { ...content.play_settings, ...settings } }, env);
    return round.get().squares.filter(({ find }) => find !== undefined).length;
  };
  expect([hiddenIn({}), hiddenIn({ artifacts_per_round: 1 }), hiddenIn({ artifacts_per_round: 8 }), hiddenIn({ grid_size: 4 })]).toEqual([2, 1, 3, 2]);
});

it("opens a square in three strikes, two scoops, or some of each", async () => {
  const game = await dig({ play_settings: { grid_size: 4, artifacts_per_round: 1, listen_to_end: true, show_text: true } });
  const bare = game.round.get().squares.filter(isBare);
  const states = (tools: readonly ("pick" | "shovel")[], square = bare.shift()): string[] =>
    tools.map((tool) => {
      if (square === undefined) throw new Error("no square");
      setTool(game, tool);
      strike(game, square);
      return square.look.get().state;
    });
  expect(states(["pick", "pick", "pick"])).toEqual(["soil", "soil", "empty"]);
  expect(states(["shovel", "shovel"])).toEqual(["soil", "empty"]);
  expect(states(["shovel", "pick"])).toEqual(["soil", "empty"]);
  expect(states(["pick", "shovel"])).toEqual(["soil", "empty"]);
  expect(env.onChange).toHaveBeenCalledTimes(4);
});

it("says what each strike did, and reminds the student of the right tool", async () => {
  const game = await dig();
  const [bare, hiding] = [squareWith(game.round.get(), isBare), squareWith(game.round.get(), isHiding)];
  const after = (act: () => void): string => {
    act();
    return game.message.get();
  };
  expect(game.message.get()).toBe("Dig with the pick or the shovel. Brush off the dirt. Find 2 artifacts!");
  setTool(game, "pick");
  expect(after(() => strike(game, bare))).toBe(texts.STR_KEEP_DIGGING);
  expect(after(() => strike(game, bare))).toBe(texts.STR_ONE_MORE.pick);
  expect(after(() => strike(game, bare))).toBe(texts.STR_EMPTY);
  expect(after(() => strike(game, bare))).toBe(texts.STR_ALREADY_DUG);
  expect(after(() => canBrush(game, hiding))).toBe(texts.STR_TOO_HARD);
  expect(after(() => open(game, hiding))).toBe(texts.STR_FOUND);
  expect(after(() => strike(game, hiding))).toBe(texts.STR_USE_BRUSH);
  expect([canBrush(game, hiding), hiding.look.get().state]).toEqual([true, "found"]);
});

it("collects a find for two points, and ends when all are collected", async () => {
  const game = await dig();
  const first = uncover(game);
  expect(game.screen.get()).toMatchObject({ kind: "card", square: { index: first.index } });
  expect(env.onCollect).not.toHaveBeenCalled();
  collect(game);
  // Another press as the card goes.
  collect(game);
  expect([game.points.get(), game.screen.get().kind, game.tool.get(), game.message.get()]).toEqual([2, "dig", "shovel", texts.stillHidden(1)]);
  uncover(game);
  collect(game);
  expect(game.message.get()).toBe(texts.STR_ALL_FOUND);
  vi.runAllTimers();
  expect([game.points.get(), game.screen.get().kind, game.collected.get().length]).toEqual([4, "end", 2]);
  expect(env.onCollect.mock.calls).toEqual([[2], [2]]);
});

it("digs again from the start, for no more points", async () => {
  const game = await dig({ play_settings: { grid_size: 2, artifacts_per_round: 1, listen_to_end: true, show_text: true } });
  uncover(game);
  collect(game);
  vi.runAllTimers();
  const before = game.round.get();
  await digAgain(game);
  expect(game.round.get()).not.toBe(before);
  expect(env.onRound).toHaveBeenCalledExactlyOnceWith(game.round.get(), false);
  expect([game.points.get(), game.collected.get().length, game.screen.get().kind, game.tool.get()]).toEqual([0, 0, "dig", "pick"]);
  expect(game.message.get()).toBe(texts.STR_FOR_FUN);
  uncover(game);
  collect(game);
  expect([env.onCollect.mock.calls.length, game.points.get(), game.collected.get().length]).toEqual([1, 0, 1]);
});

const TALKING = { artifacts: [artifact("lamp", { audio: RECORDING })], play_settings: { grid_size: 2, artifacts_per_round: 1, listen_to_end: true, show_text: false } };

it("gives the points after the recording was heard to its end", async () => {
  const recordings = fakeRecordings();
  const game = await dig(TALKING);
  const { find } = uncover(game);
  collect(game);
  expect([recordings.started(), game.mustListen.get(), game.points.get(), find?.heardToEnd]).toEqual([1, true, 0, false]);
  await recordings.end();
  expect([game.mustListen.get(), find?.heardToEnd]).toEqual([false, true]);
  if (find !== undefined) listen(game, find);
  // Again, which it does not have to be.
  collect(game);
  expect([recordings.started(), game.points.get(), game.voice.playing.get()]).toEqual([2, 2, null]);
});

it("does not wait for a recording that does not play, or when the teacher does not ask for it", async () => {
  const recordings = fakeRecordings();
  const broken = await dig(TALKING);
  const { find } = uncover(broken);
  recordings.fail();
  expect([broken.mustListen.get(), broken.trouble.get(), find?.heardToEnd]).toEqual([false, "failed", false]);
  collect(broken);
  expect(broken.points.get()).toBe(2);

  const free = await dig({ ...TALKING, play_settings: { ...TALKING.play_settings, listen_to_end: false } });
  const square = uncover(free);
  collect(free);
  expect([free.points.get(), square.find?.heardToEnd]).toEqual([2, false]);
});

it("does not take a recording that ended too soon for heard", async () => {
  for (const isSilent of [false, true]) {
    const recordings = fakeRecordings({ isSilent });
    const game = await dig(TALKING);
    const { find } = uncover(game);
    await recordings.end(0.3);
    expect([game.mustListen.get(), game.trouble.get(), find?.heardToEnd]).toEqual([false, "failed", false]);
    vi.restoreAllMocks();
  }
});

it("shows the text when nothing is heard of a recording, which can still be heard after that", async () => {
  const recordings = fakeRecordings({ isSilent: true });
  const game = await dig(TALKING);
  const { find } = uncover(game);
  vi.advanceTimersByTime(15_000);
  expect([game.mustListen.get(), game.trouble.get(), find?.heardToEnd]).toEqual([false, "silent", false]);
  await recordings.end();
  expect(find?.heardToEnd).toBe(true);
});

it("shows a find only once the JIG goes on", async () => {
  const game = await dig();
  const square = squareWith(game.round.get(), isHiding);
  open(game, square);
  clean(game, square);
  setPaused(game, true);
  vi.runAllTimers();
  expect(game.screen.get().kind).toBe("dig");
  setPaused(game, false);
  expect(game.screen.get().kind).toBe("card");
});

it("keeps to its limits whatever was saved", async () => {
  const game = await dig({ play_settings: { ...contentOf().play_settings, grid_size: 200, artifacts_per_round: 0 } });
  expect([game.round.get().squares.length, game.hidden]).toEqual([16, 1]);
  expect((await dig({ artifacts: [] })).screen.get().kind).toBe("end");
});

it("tells how to brush, and shows how much dirt is left", async () => {
  const game = await dig();
  const square = squareWith(game.round.get(), isHiding);
  open(game, square);
  setTool(game, "brush");
  expect([game.message.get(), square.dirtLeft.get(), canBrush(game, square), game.message.get()]).toEqual([texts.STR_FOUND, 1, true, texts.STR_RUB]);
  wipe(game, square, 0.5, 0.5);
  expect(square.dirtLeft.get()).toBeLessThan(1);
  expect(square.look.get().state).toBe("found");
});

it("does nothing while the JIG is paused", async () => {
  const game = await dig();
  const square = squareWith(game.round.get(), isHiding);
  setPaused(game, true);
  strike(game, square);
  expect([square.look.get().depth, canBrush(game, square)]).toEqual([0, false]);
  setPaused(game, false);
  strike(game, square);
  expect(square.look.get().depth).toBe(1);
});

it("in 3D, is clean when the dirt on the artifact is gone, wherever else the brush was not", async () => {
  // The first two cells of the first row.
  const { scene } = fakeScene([0, 1]);
  const game = await dig();
  const square = squareWith(game.round.get(), isHiding);
  open(game, square);
  setTool(game, "brush");
  wipe(game, square, 0.9, 0.9);
  expect(square.look.get().state).toBe("found");
  wipe(game, square, 0.12, 0.06);
  expect(square.look.get().state).toBe("clean");
  vi.runAllTimers();
  collect(game);
  expect([scene.deal, scene.enter, scene.brush, scene.clean, scene.present, scene.collect].map(({ mock }) => mock.calls.length)).toEqual([1, 1, 2, 1, 1, 1]);
});

it("goes on as a flat board when the browser takes the 3D view away", async () => {
  const { scene, lose } = fakeScene();
  const game = await dig();
  const square = squareWith(game.round.get(), isHiding);
  strike(game, square);
  lose();
  expect([game.scene.get(), scene.dispose.mock.calls.length, game.screen.get().kind, square.look.get().depth]).toEqual([null, 1, "dig", 1]);
  uncover(game);
  collect(game);
  expect(game.points.get()).toBe(2);
});

it("is a flat board when the browser takes the 3D view away while it loads, or when that takes too long", async () => {
  const { scene, lose } = fakeScene();
  scene.deal.mockImplementationOnce(() => Promise.resolve(lose()));
  const lost = await dig();
  expect([lost.scene.get(), lost.isReady.get(), scene.dispose.mock.calls.length]).toEqual([null, true, 1]);

  scene.deal.mockImplementationOnce(() => new Promise(() => undefined));
  const slow = createGame(contentOf(), env);
  games.push(slow);
  const opened = openSite(slow, document.createElement("div"), () => undefined);
  await vi.advanceTimersByTimeAsync(30_000);
  await opened;
  expect([slow.scene.get(), slow.isReady.get(), scene.dispose.mock.calls.length]).toEqual([null, true, 2]);
});

it("buries the teacher's picture, also a GIF, which has one file for every size", async () => {
  const { scene } = fakeScene();
  const image = { id: RECORDING.id, lib: "User" } as const;
  await dig({ artifacts: [artifact("lamp", { image: { ...image, kind: "gif" } })] });
  await dig({ artifacts: [artifact("lamp", { image: { ...image, kind: "png" } })] });
  const pictures = scene.deal.mock.calls.flatMap(([, items]) => items.map(({ picture }) => picture?.split("/").at(-1)));
  expect(pictures).toEqual(["animation.gif", "resized.png"]);
});
