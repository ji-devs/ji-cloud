// The dig in 3D: the landscape, the soil, the artifacts in it and the tool in the student's hand. It draws what the game
// tells it, and knows no rules.
//
// Consumers: ../game/state.ts loads it when a dig opens, and goes on without it (the flat board) where it can't run.
import type { DigSiteLandscape } from "../../../../../contract/index";
import { rethrowIfCrash } from "../../../../../lib/crash";
import { sceneFileOf, sceneTextureUrl, type ModelName, type Tool } from "../../common/models";
import { glowTexture, loadModelOrPicture, loadPhoto, loadTexture, type Model } from "./assets";
import { createRig } from "./camera";
import { createCloseUp } from "./close-up";
import { createEarth } from "./earth";
import { createGround } from "./ground";
import { createHand } from "./hand";
import type { Common } from "./landscape";
import { at, HALF_SITE, SOIL_LEVEL } from "./math";
import { createOpenAir } from "./open-air";
import { createPiece, type Piece } from "./piece";
import { ACESFilmicToneMapping, DirectionalLight, PCFSoftShadowMap, Plane, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from "./three";
import { createTunnel } from "./tunnel";

/** What is under a square: a model, or the URL of the teacher's picture. */
export interface Buried {
  readonly square: number;
  readonly model: ModelName;
  readonly picture: string | null;
}

export interface SquarePoint {
  readonly square: number;
  /** In the square, 0 to 1. */
  readonly x: number;
  readonly y: number;
}

/** In px of the page, from the corner of the stage. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface DigScene {
  /** New soil with these artifacts under it. */
  deal(perSide: number, items: readonly Buried[]): Promise<void>;
  /** From the street to the site. */
  enter(): Promise<void>;
  /** The square at a point of the page. */
  squareAt(clientX: number, clientY: number): SquarePoint | undefined;
  boxOf(square: number): Box;
  setTool(tool: Tool): void;
  /** The tool goes to that point of the page. */
  pointTo(clientX: number, clientY: number): void;
  /** The tool goes to that square. */
  aimAt(square: number): void;
  putAway(): void;
  /** Opens a square to a depth of 1 to 3; at 3 what is in it can be seen. */
  strike(square: number, depth: number): void;
  sweep(isSweeping: boolean): void;
  /** The cells of an open square that its artifact covers, of a grid with so many along each side. */
  cellsOf(square: number, perSide: number): ReadonlySet<number>;
  brush(square: number, x: number, y: number): void;
  clean(square: number): void;
  present(square: number): void;
  turn(dx: number, dy: number): void;
  hold(isHeld: boolean): void;
  collect(): void;
  setPaused(isPaused: boolean): void;
  dispose(): void;
}

export interface SceneOptions {
  /** Its canvas becomes the first child, as large as this. */
  readonly stage: HTMLElement;
  readonly landscape: DigSiteLandscape;
  /** The squares are at other places on the screen. */
  readonly onLayout: () => void;
  /** The computer took the graphics away, so there is nothing to see any more. */
  readonly onLost: () => void;
}

/** After a swing begins, until the tool hits the ground. */
const HIT_MS = 150;
/** After a find shows, until the camera goes to it. */
const FOCUS_MS = 350;
const OPEN_DEPTH = 3;

function createRenderer(): WebGLRenderer {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  Object.assign(renderer.domElement.style, { position: "absolute", inset: "0", width: "100%", height: "100%" });
  return renderer;
}

function createSun(color: string, strength: number): DirectionalLight {
  const sun = new DirectionalLight(color, strength);
  sun.position.set(-1.7, 6.5, 1.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 1, far: 11 });
  Object.assign(sun.shadow, { bias: -0.0006, normalBias: 0.018, radius: 4 });
  return sun;
}

async function loadCommon(): Promise<Common> {
  const [soil, soilNormal] = await Promise.all([loadTexture(sceneTextureUrl("soil_c"), { isColor: true, repeats: true }), loadTexture(sceneTextureUrl("soil_n"), { repeats: true })]);
  return { soil, soilNormal, glow: glowTexture() };
}

/** The teacher's picture, or the model it stands for when it doesn't load. */
const loadPhotoOrModel = (url: string, model: ModelName): Promise<Model> =>
  loadPhoto(url).catch((error: unknown) => {
    rethrowIfCrash(error);
    return loadModelOrPicture(model);
  });

/** Fails where the computer has no 3D graphics, and when a file of the landscape or the tools does not load. */
export async function createScene({ stage, landscape, onLayout, onLost }: SceneOptions): Promise<DigScene> {
  const renderer = createRenderer();
  const canvas = renderer.domElement;
  try {
    return await fillScene(renderer, { stage, landscape, onLayout, onLost });
  } catch (error) {
    rethrowIfCrash(error);
    canvas.remove();
    renderer.dispose();
    throw error;
  }
}

async function fillScene(renderer: WebGLRenderer, { stage, landscape, onLayout, onLost }: SceneOptions): Promise<DigScene> {
  const canvas = renderer.domElement;
  const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scene = new Scene();
  const file = sceneFileOf(landscape);
  const common = await loadCommon();
  const [surroundings, hand] = await Promise.all([
    file === "tunnel" ? createTunnel(scene, renderer, common, isStill) : createOpenAir(scene, renderer, common, file),
    createHand(scene, renderer, isStill),
  ]);
  scene.add(createSun(surroundings.sun.color, surroundings.sun.strength));
  const ground = createGround(scene, common);
  const earth = createEarth(scene, common, ground.heightAt, isStill);
  const rig = createRig(isStill);
  const { camera } = rig;
  scene.add(camera);
  const closeUp = createCloseUp(camera, renderer, common, isStill);
  let pieces: Piece[] = [];
  const pieceIn = (square: number): Piece | undefined => pieces.find(({ spot }) => spot.index === square);

  const ray = new Raycaster();
  const soilPlane = new Plane(at(0, 1, 0), -SOIL_LEVEL + 0.02);
  const onSoil = (clientX: number, clientY: number): Vector3 | null => {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2), camera);
    return ray.ray.intersectPlane(soilPlane, new Vector3());
  };

  let [isOver, isPaused, last] = [false, false, performance.now()];
  const later = (run: () => void, ms: number): void => {
    setTimeout(() => {
      if (!isOver) run();
    }, ms);
  };
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (isPaused) return;
    const time = now / 1000;
    if (rig.step(dt, time)) onLayout();
    surroundings.step(rig.arrived(), time);
    ground.step(dt, time);
    earth.step(dt);
    for (const piece of pieces) piece.step(dt);
    closeUp.step(dt);
    hand.step(dt, time, rig.arrived() === 1 && !closeUp.isOpen());
    renderer.render(scene, camera);
  };

  const resize = (): void => {
    const { clientWidth: width, clientHeight: height } = stage;
    if (width === 0 || height === 0) return;
    // Sharp enough on a tablet, and not more pixels than an old one can draw.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, width * height > 1.3e6 ? 1.25 : 1.75));
    renderer.setSize(width, height, false);
    rig.setShape(width / height);
    onLayout();
  };
  const observer = new ResizeObserver(resize);
  const lose = (event: Event): void => {
    event.preventDefault();
    if (!isOver) onLost();
  };

  if (renderer.getContext().isContextLost()) throw new Error("the browser took the 3D view away while it loaded");
  stage.prepend(canvas);
  canvas.addEventListener("webglcontextlost", lose);
  observer.observe(stage);
  resize();
  renderer.setAnimationLoop(frame);

  return {
    async deal(perSide, items) {
      const models = await Promise.all(items.map(({ model, picture }) => (picture === null ? loadModelOrPicture(model) : loadPhotoOrModel(picture, model))));
      if (isOver) return;
      for (const piece of pieces) piece.dispose();
      ground.lay(perSide);
      pieces = items.flatMap(({ square }, index) => {
        const [model, spot] = [models[index], ground.spots[square]];
        return model === undefined || spot === undefined ? [] : [createPiece(scene, ground, common, model, spot)];
      });
      // Seen once behind the start screen, so that the first find does not stop the picture for a moment.
      for (const { mesh } of pieces) mesh.visible = true;
      renderer.render(scene, camera);
      for (const { mesh } of pieces) mesh.visible = false;
      rig.focus(undefined);
    },
    enter: () => rig.enter(),
    squareAt(clientX, clientY) {
      const point = onSoil(clientX, clientY);
      const spot = point === null ? undefined : ground.spotAt(point.x, point.z);
      if (point === null || spot === undefined) return undefined;
      const { squareSize } = ground;
      return { square: spot.index, x: (point.x - spot.x) / squareSize + 0.5, y: (point.z - spot.z) / squareSize + 0.5 };
    },
    boxOf(square) {
      const spot = ground.spots[square];
      if (spot === undefined) return { x: 0, y: 0, width: 0, height: 0 };
      const half = ground.squareSize / 2;
      const corners = [[-half, -half], [half, -half], [half, half], [-half, half]].map(([dx = 0, dz = 0]) => at(spot.x + dx, SOIL_LEVEL, spot.z + dz).project(camera));
      const xs = corners.map(({ x }) => ((x + 1) / 2) * stage.clientWidth);
      const ys = corners.map(({ y }) => ((1 - y) / 2) * stage.clientHeight);
      const [x, y] = [Math.min(...xs), Math.min(...ys)];
      return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    },
    setTool(tool) {
      hand.setTool(tool);
      ground.highlight(undefined);
    },
    pointTo(clientX, clientY) {
      const { left, top, width, height } = canvas.getBoundingClientRect();
      rig.lean(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2);
      const point = rig.arrived() === 1 ? onSoil(clientX, clientY) : null;
      if (point === null) return;
      const isInSite = Math.abs(point.x) < HALF_SITE && Math.abs(point.z) < HALF_SITE;
      hand.moveTo(at(point.x, isInSite ? Math.max(ground.heightAt(point.x, point.z), SOIL_LEVEL - 0.12) + 0.01 : 0.02, point.z));
      ground.highlight(ground.spotAt(point.x, point.z));
    },
    aimAt(square) {
      const spot = ground.spots[square];
      if (spot === undefined) return;
      hand.moveTo(at(spot.x, ground.heightAt(spot.x, spot.z) + 0.01, spot.z));
      ground.highlight(spot);
    },
    putAway() {
      hand.putAway();
      ground.highlight(undefined);
    },
    strike(square, depth) {
      const spot = ground.spots[square];
      if (spot === undefined) return;
      hand.swing();
      later(
        () => {
          const isOpen = depth === OPEN_DEPTH;
          ground.dig(spot, depth);
          const piece = isOpen ? pieceIn(square) : undefined;
          if (piece !== undefined) {
            piece.bury();
            later(() => rig.focus(spot), FOCUS_MS);
          }
          earth.burst(spot.x, spot.z, { count: isOpen ? 22 : 14, up: 1.9 });
          earth.dust(spot.x, spot.z, { count: isOpen ? 9 : 5, size: ground.squareSize * 0.55, opacity: 0.4 });
        },
        isStill ? 0 : HIT_MS,
      );
    },
    sweep: (isSweeping) => hand.sweep(isSweeping),
    cellsOf: (square, perSide) => pieceIn(square)?.cells(perSide) ?? new Set(),
    brush(square, x, y) {
      const piece = pieceIn(square);
      if (piece === undefined) return;
      piece.brush(x, y);
      const [worldX, worldZ] = [piece.spot.x + (x - 0.5) * ground.squareSize, piece.spot.z + (y - 0.5) * ground.squareSize];
      earth.burst(worldX, worldZ, { count: 1, up: 0.9, spread: 0.7 });
      earth.dust(worldX, worldZ, { count: 1, size: 0.16, opacity: 0.2 });
    },
    clean(square) {
      const piece = pieceIn(square);
      if (piece === undefined) return;
      piece.clean();
      earth.dust(piece.spot.x, piece.spot.z, { count: 8, size: ground.squareSize * 0.4, opacity: 0.3 });
    },
    present(square) {
      const piece = pieceIn(square);
      if (piece !== undefined) closeUp.present(piece);
    },
    turn: (dx, dy) => closeUp.turn(dx, dy),
    hold: (isHeld) => closeUp.hold(isHeld),
    collect() {
      closeUp.collect();
      rig.focus(undefined);
    },
    setPaused(next) {
      isPaused = next;
    },
    dispose() {
      isOver = true;
      renderer.setAnimationLoop(null);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", lose);
      canvas.remove();
      renderer.dispose();
    },
  };
}
