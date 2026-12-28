// The rules of a dig: which squares hide something, what each tool does, what a find is worth, and when a round is over.
//
// A square opens in three strikes of the pick or two scoops of the shovel, and the two can be mixed. A find is brushed
// clean, then its card shows, and it is worth two points once collected. A wrong tool gives a reminder and costs nothing.
// The scene draws it in 3D. Where that can't run, there is no scene, and the same squares are a flat board.
// Consumers: ../base.ts, ../view. Cases: state.test.ts, ../player.test.tsx.
import type { DigSiteArtifact, DigSiteContent, DigSitePeriod, DigSitePlaySettings, ModuleAssist } from "../../../../../contract/index";
import { rethrowIfCrash } from "../../../../../lib/crash";
import { DIG_SITE_GRID_SIZE, DIG_SITE_POINTS_EACH, digSiteHiddenCount } from "../../../../../lib/module-body/dig-site";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { moduleImageUrl } from "../../../../../lib/path";
import { random as pageRandom, type Random } from "../../../../../lib/random";
import { defaultInstructions } from "../../common/instructions";
import { modelNamed, type Tool } from "../../common/models";
import type { DigScene } from "../scene/scene";
import { createSounds, type Sounds } from "./sounds";
import * as texts from "./texts";
import { createVoice, type Voice, type VoiceTrouble } from "./voice";

/** How deep a square is when it is open. */
const OPEN_DEPTH = 3;
const DEPTH_OF = { pick: 1, shovel: 2 } as const satisfies Record<Exclude<Tool, "brush">, number>;

/** The dirt on a find is in cells, so many along each side of its square. */
const CELLS = 8;
/** On the flat board, all but the corners. */
const ROUND_CELLS: readonly number[] = Array.from({ length: CELLS ** 2 }, (_, cell) => cell).filter((cell) => Math.hypot((cell % CELLS) - 3.5, Math.floor(cell / CELLS) - 3.5) < 4.1);
const middleOf = (cell: number): readonly [number, number] => [((cell % CELLS) + 0.5) / CELLS, (Math.floor(cell / CELLS) + 0.5) / CELLS];
/** How far from its middle the brush cleans, as a part of the square. */
const BRUSH_REACH = 0.17;
/** As clean as this is clean: the last of the dirt goes by itself. */
const LEFT_PART = 0.2;
/** What one press of a key brushes off. */
const CELLS_PER_KEY = 5;

const HIT_MS = 140;
const RESULT_MS = 420;
const CARD_MS = 950;
const END_MS = 1100;
const BRUSH_SOUND_MS = 210;
/** Nobody waits longer than this for the 3D view: the flat board needs nothing more to load. */
const LOAD_MS = 30_000;

/** soil: not open yet; empty: open, with nothing in it; found: a find under dirt; clean: a find without it. */
export type SquareState = "soil" | "empty" | "found" | "clean";

export interface Find {
  readonly artifact: DigSiteArtifact;
  uncovered: boolean;
  collected: boolean;
  /** null: it has no recording. */
  heardToEnd: boolean | null;
}

export interface Square {
  readonly index: number;
  readonly find: Find | undefined;
  readonly look: Mutable<{ readonly depth: number; readonly state: SquareState }>;
  /** The cells with dirt on the artifact, from the first stroke of the brush on. */
  dirt: { readonly cells: Set<number>; readonly atFirst: number } | undefined;
  /** The part of that dirt which is still there. */
  readonly dirtLeft: Mutable<number>;
}

export interface Round {
  readonly squares: readonly Square[];
  readonly finds: readonly Find[];
}

/** entering: the camera goes to the site. burying: the next round is made. */
export type Screen =
  | { readonly kind: "start" | "entering" | "dig" | "end" | "burying" }
  | { readonly kind: "card"; readonly square: Square; readonly find: Find };

/** How the game talks to the JIG player. */
export interface GameEnv {
  readonly onRound: (round: Round, isFirst: boolean) => void;
  readonly onCollect: (points: number) => void;
  readonly onChange: (round: Round) => void;
  /** The student is done with the activity. */
  readonly onDone: () => void;
  readonly random?: Random;
}

export interface Game {
  readonly env: GameEnv;
  readonly period: DigSitePeriod;
  readonly artifacts: readonly DigSiteArtifact[];
  readonly settings: DigSitePlaySettings;
  readonly instructions: { readonly text: string; readonly audio: ModuleAssist["audio"] };
  /** How many artifacts a round hides. */
  readonly hidden: number;
  readonly round: Mutable<Round>;
  readonly screen: Mutable<Screen>;
  readonly tool: Mutable<Tool>;
  readonly message: Mutable<string>;
  readonly points: Mutable<number>;
  /** In the order they were collected. */
  readonly collected: Mutable<readonly Find[]>;
  /** Whether the student has to listen before the points of the open card. */
  readonly mustListen: Mutable<boolean>;
  /** What is wrong with the recording of the open card, whose text shows then. */
  readonly trouble: Mutable<VoiceTrouble | null>;
  /** null: a flat board. */
  readonly scene: Mutable<DigScene | null>;
  /** Whether the landscape and the first round are there. */
  readonly isReady: Mutable<boolean>;
  readonly isPaused: Mutable<boolean>;
  readonly voice: Voice;
  readonly sounds: Sounds;
  /** The tool to go back to after the brush. */
  digger: Exclude<Tool, "brush">;
  /** Only this one gives points: the JIG counts an activity once. */
  readonly isFirstRound: Mutable<boolean>;
  /** A find is clean, and its card is about to show. */
  isBusy: boolean;
  isOver: boolean;
  lastBrushSound: number;
  /** What came due while the JIG was paused. */
  held: (() => void)[];
}

const randomOf = ({ random = pageRandom }: GameEnv): Random => random;

function newRound({ artifacts, settings }: Pick<Game, "artifacts" | "settings">, hidden: number, random: Random): Round {
  const finds = random.shuffle([...artifacts]).slice(0, hidden).map((artifact): Find => ({ artifact, uncovered: false, collected: false, heardToEnd: artifact.audio === null ? null : false }));
  const places = random.shuffle(Array.from({ length: settings.grid_size ** 2 }, (_, index) => index)).slice(0, hidden);
  const squares = Array.from({ length: settings.grid_size ** 2 }, (_, index): Square => ({ index, find: finds[places.indexOf(index)], look: createMutable({ depth: 0, state: "soil" }), dirt: undefined, dirtLeft: createMutable(1) }));
  return { squares, finds };
}

/** The server does not check the numbers of a saved activity. */
function withinLimits(settings: DigSitePlaySettings): DigSitePlaySettings {
  const { min, max } = DIG_SITE_GRID_SIZE;
  return { ...settings, grid_size: Math.min(max, Math.max(min, settings.grid_size)), artifacts_per_round: Math.max(1, settings.artifacts_per_round) };
}

export function createGame({ period, artifacts, play_settings, instructions }: DigSiteContent, env: GameEnv): Game {
  const settings = withinLimits(play_settings);
  const hidden = digSiteHiddenCount(settings, artifacts.length);
  const text = (instructions.text ?? "").trim() || defaultInstructions(settings, artifacts.length);
  return {
    env,
    period,
    artifacts,
    settings,
    instructions: { text, audio: instructions.audio },
    hidden,
    round: createMutable(newRound({ artifacts, settings }, hidden, randomOf(env))),
    screen: createMutable<Screen>({ kind: "start" }),
    tool: createMutable<Tool>("pick"),
    message: createMutable(text),
    points: createMutable(0),
    collected: createMutable<readonly Find[]>([]),
    mustListen: createMutable(false),
    trouble: createMutable<VoiceTrouble | null>(null),
    scene: createMutable<DigScene | null>(null),
    isReady: createMutable(false),
    isPaused: createMutable(false),
    voice: createVoice(),
    sounds: createSounds(),
    digger: "pick",
    isFirstRound: createMutable(true),
    isBusy: false,
    isOver: false,
    lastBrushSound: 0,
    held: [],
  };
}

/** Not while the JIG is paused: then it waits until the student goes on. */
function later(game: Game, run: () => void, ms: number): void {
  setTimeout(() => {
    if (game.isOver) return;
    if (game.isPaused.get()) game.held.push(run);
    else run();
  }, ms);
}

/** Without artifacts there is nothing to dig for. */
const toSite = ({ screen, hidden }: Game): void => screen.set({ kind: hidden === 0 ? "end" : "dig" });

/** Puts the round's artifacts under the squares of the scene. */
function deal(game: Game, scene: DigScene): Promise<void> {
  const items = game.round.get().squares.flatMap(({ index, find }) => {
    if (find === undefined) return [];
    const { image, model } = find.artifact;
    return [{ square: index, model: modelNamed(model), picture: image === null ? null : moduleImageUrl(image.lib, image.kind, "Resized", image.id) }];
  });
  return scene.deal(game.settings.grid_size, items);
}

/** The flat board goes on from where the scene was. */
export function loseScene(game: Game): void {
  const scene = game.scene.get();
  game.scene.set(null);
  scene?.dispose();
  if (game.screen.get().kind === "entering") toSite(game);
}

async function inTime(work: Promise<void>): Promise<void> {
  let limit: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    limit = setTimeout(() => reject(new Error(`the 3D view took more than ${LOAD_MS} ms`)), LOAD_MS);
  });
  try {
    await Promise.race([work, late]);
  } finally {
    clearTimeout(limit);
  }
}

/** Loads the landscape into `stage`. Without 3D graphics, or when it does not load in time, the board is flat. */
export async function openSite(game: Game, stage: HTMLElement, onLayout: () => void): Promise<void> {
  let scene: DigScene | undefined;
  let isGivenUp = false;
  const load = async (): Promise<void> => {
    const { createScene } = await import("../scene/scene");
    if (game.isOver || isGivenUp) return;
    let isLost = false;
    const onLost = (): void => {
      isLost = true;
      loseScene(game);
    };
    const made = await createScene({ stage, landscape: game.period.landscape, onLayout, onLost });
    if (isGivenUp) return made.dispose();
    scene = made;
    await deal(game, made);
    if (isLost) throw new Error("the browser took the 3D view away");
  };
  try {
    await inTime(load());
  } catch (error) {
    rethrowIfCrash(error);
    console.warn("the dig is flat: its 3D view does not run here", error);
    isGivenUp = true;
    scene?.dispose();
    scene = undefined;
  }
  if (game.isOver) {
    scene?.dispose();
    return;
  }
  scene?.setPaused(game.isPaused.get());
  scene?.setTool(game.tool.get());
  game.scene.set(scene ?? null);
  game.isReady.set(true);
}

/** The JIG player started the activity: the student hears the instructions, and the round counts. */
export function begin(game: Game): void {
  game.env.onRound(game.round.get(), game.isFirstRound.get());
  playInstructions(game);
}

export function playInstructions({ instructions, voice }: Game): void {
  if (instructions.audio !== null) voice.play(instructions.audio);
}

/** "Start digging". Within the click, so that the sounds may play from now on. */
export async function start(game: Game): Promise<void> {
  if (!game.isReady.get() || game.screen.get().kind !== "start") return;
  game.sounds.unlock();
  const scene = game.scene.get();
  if (scene === null) return toSite(game);
  game.screen.set({ kind: "entering" });
  await scene.enter();
  if (!game.isOver && game.screen.get().kind === "entering") toSite(game);
}

export function setTool(game: Game, tool: Tool): void {
  if (tool !== "brush") game.digger = tool;
  game.tool.setNeq(tool);
  game.scene.get()?.setTool(tool);
}

/** Whether the student can dig and brush now. */
export const isDigging = (game: Game): boolean => game.screen.get().kind === "dig" && !game.isPaused.get();

function remind(game: Game, message: string): void {
  game.message.set(message);
  game.sounds.soft();
}

/** The pick or the shovel on a square. */
export function strike(game: Game, square: Square): void {
  const { digger, sounds } = game;
  const { depth: before, state } = square.look.get();
  if (!isDigging(game) || game.isBusy || state === "clean") return;
  if (state === "empty") return remind(game, texts.STR_ALREADY_DUG);
  if (state === "found") return remind(game, texts.STR_USE_BRUSH);

  const depth = Math.min(OPEN_DEPTH, before + DEPTH_OF[digger]);
  const scene = game.scene.get();
  scene?.strike(square.index, depth);
  later(game, () => sounds[digger](), scene === null ? 0 : HIT_MS);
  if (depth < OPEN_DEPTH) {
    square.look.set({ depth, state });
    game.message.set(depth === OPEN_DEPTH - 1 ? texts.STR_ONE_MORE[digger] : texts.STR_KEEP_DIGGING);
    return;
  }
  const { find } = square;
  square.look.set({ depth, state: find === undefined ? "empty" : "found" });
  if (find !== undefined) find.uncovered = true;
  later(game, () => (find === undefined ? sounds.empty() : sounds.found()), RESULT_MS);
  game.message.set(find === undefined ? texts.STR_EMPTY : texts.STR_FOUND);
  game.env.onChange(game.round.get());
}

/** Whether the brush does something there. The student is told how to use it, or why not here. */
export function canBrush(game: Game, square: Square): boolean {
  if (!isDigging(game) || game.isBusy) return false;
  const { state } = square.look.get();
  if (state === "found") {
    game.message.setNeq(texts.STR_RUB);
    return true;
  }
  if (state !== "clean") remind(game, state === "empty" ? texts.STR_ALREADY_DUG : texts.STR_TOO_HARD);
  return false;
}

/** Only where the artifact is, so that one that looks clean is clean. */
function dirtOn(game: Game, square: Square): NonNullable<Square["dirt"]> {
  if (square.dirt === undefined) {
    const covered = game.scene.get()?.cellsOf(square.index, CELLS);
    const cells = new Set(covered === undefined || covered.size === 0 ? ROUND_CELLS : covered);
    square.dirt = { cells, atFirst: cells.size };
  }
  return square.dirt;
}

/** The brush on a point of a find's square, 0 to 1. */
export function wipe(game: Game, square: Square, x: number, y: number): void {
  const { find, look } = square;
  if (!isDigging(game) || game.isBusy || find === undefined || look.get().state !== "found") return;
  const scene = game.scene.get();
  scene?.brush(square.index, x, y);
  const { cells, atFirst } = dirtOn(game, square);
  for (const cell of cells) {
    const [cellX, cellY] = middleOf(cell);
    if (Math.hypot(cellX - x, cellY - y) < BRUSH_REACH) cells.delete(cell);
  }
  square.dirtLeft.setNeq(cells.size / atFirst);
  const now = Date.now();
  if (now - game.lastBrushSound > BRUSH_SOUND_MS) {
    game.lastBrushSound = now;
    game.sounds.brush();
  }
  if (cells.size > atFirst * LEFT_PART) return;
  game.isBusy = true;
  look.set({ depth: OPEN_DEPTH, state: "clean" });
  scene?.clean(square.index);
  game.message.set(find.artifact.name);
  later(game, () => showCard(game, square, find), CARD_MS);
}

/** The brush by the keyboard: a few cells with each press. */
export function wipeSome(game: Game, square: Square): void {
  for (const cell of randomOf(game.env).shuffle([...dirtOn(game, square).cells]).slice(0, CELLS_PER_KEY)) wipe(game, square, ...middleOf(cell));
}

function showCard(game: Game, square: Square, find: Find): void {
  const { audio } = find.artifact;
  game.trouble.set(null);
  game.mustListen.set(audio !== null && game.settings.listen_to_end);
  game.screen.set({ kind: "card", square, find });
  const scene = game.scene.get();
  scene?.putAway();
  scene?.present(square.index);
  listen(game, find);
}

/** The recording of an artifact; its text shows if that can't be played. */
export function listen(game: Game, find: Find): void {
  const { audio } = find.artifact;
  if (audio === null) return;
  game.voice.play(audio, (outcome) => {
    if (outcome !== "heard") game.trouble.set(outcome);
    else if (find.heardToEnd !== true) {
      find.heardToEnd = true;
      game.env.onChange(game.round.get());
    }
    game.mustListen.set(false);
  });
}

/** "Collect 2 points", or in a later round only "Collect". */
export function collect(game: Game): void {
  const screen = game.screen.get();
  if (screen.kind !== "card" || game.mustListen.get()) return;
  screen.find.collected = true;
  game.isBusy = false;
  game.voice.stop();
  game.scene.get()?.collect();
  game.collected.set([...game.collected.get(), screen.find]);
  game.sounds.collected();
  if (game.isFirstRound.get()) {
    game.points.set(game.points.get() + DIG_SITE_POINTS_EACH);
    game.env.onCollect(DIG_SITE_POINTS_EACH);
  }
  game.env.onChange(game.round.get());
  game.screen.set({ kind: "dig" });
  const left = game.hidden - game.collected.get().length;
  setTool(game, game.digger);
  game.message.set(left === 0 ? texts.STR_ALL_FOUND : texts.stillHidden(left));
  if (left > 0) return;
  // Nothing more to dig for.
  game.isBusy = true;
  later(
    game,
    () => {
      game.sounds.finished();
      game.trouble.set(null);
      game.screen.set({ kind: "end" });
    },
    END_MS,
  );
}

/** Another round, for no more points. */
export async function digAgain(game: Game): Promise<void> {
  if (game.screen.get().kind !== "end") return;
  game.voice.stop();
  game.screen.set({ kind: "burying" });
  game.isFirstRound.setNeq(false);
  const round = newRound(game, game.hidden, randomOf(game.env));
  game.round.set(round);
  const scene = game.scene.get();
  try {
    if (scene !== null) await inTime(deal(game, scene));
  } catch (error) {
    rethrowIfCrash(error);
    loseScene(game);
  }
  if (game.isOver) return;
  game.isBusy = false;
  game.points.set(0);
  game.collected.set([]);
  setTool(game, "pick");
  game.message.set(texts.STR_FOR_FUN);
  game.env.onRound(round, false);
  toSite(game);
}

export function setPaused(game: Game, isPaused: boolean): void {
  game.isPaused.setNeq(isPaused);
  game.scene.get()?.setPaused(isPaused);
  if (!isPaused) for (const run of game.held.splice(0)) run();
}

export function dispose(game: Game): void {
  game.isOver = true;
  game.voice.stop();
  game.sounds.dispose();
  game.scene.get()?.dispose();
}
