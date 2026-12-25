// Drag & Drop: things to put in their right place on a picture
// (frontend/apps/crates/entry/kids/src/kidzone/studio/drag.rs).
//
// Consumers: editor.ts, the views of drag. Cases: drag.test.tsx.
import {
  bodyToBodyByKind,
  dragDropBody,
  dragDropContentToWire,
  type Body,
  type DragDropContent,
  type DragDropModuleData,
  type Image,
  type Transform,
} from "../../../../contract/index";
import { identityTransform } from "../../../../lib/module-body/body";
import { dragDropBodyExt } from "../../../../lib/module-body/drag-drop";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { EditorBase } from "../editor-base";
import { area, pictureLayer, readPicture, type Limits, type Point } from "../scene/geometry";
import { change, type Studio } from "../state";

const STR_NEED = "Choose a picture and add at least 2 things.";

export const MOST_THINGS = 6;
/** MIN_STUDENT_DRAG_THINGS (shared/rust/src/domain/student.rs:378) */
const MIN_THINGS = 2;

/** The box a thing is made to fit, as a part of the picture. The same numbers are in the page's CSS (.thing). */
const SIZE: Point = [0.13, 0.2];
/** The size of the picture in the player's own units (drag.rs:43) */
const STAGE: Point = [1920, 1080];
/** Where things wait to be dragged: a strip along the bottom (drag.rs:45) */
const WAITING_Y = 0.89;
/** Right places are above that strip */
export const LIMITS: Limits = { min: [SIZE[0] / 2, SIZE[1] / 2], max: [1 - SIZE[0] / 2, 0.68] };

export interface Thing {
  readonly image: Image;
  readonly at: Mutable<Point>;
  /** From the picture's own size to one that fits. Known once it's on the screen. */
  readonly scale: Mutable<number>;
}

export interface DragEditor extends EditorBase {
  readonly type: "Drag";
  readonly picture: Mutable<Image | null>;
  readonly things: Mutable<readonly Thing[]>;
  readonly chosen: Mutable<Thing | null>;
}

function transformAt(thing: Thing, [x, y]: Point): Transform {
  const scale = thing.scale.get();
  // From the middle
  return { ...identityTransform(), translation: [x - 0.5, y - 0.5, 0], scale: [scale, scale, 1] };
}

function withThings(firstPicture: Image | null, saved: readonly Thing[]): DragEditor {
  const picture = createMutable(firstPicture);
  const things = createMutable(saved);
  return {
    type: "Drag",
    picture,
    things,
    chosen: createMutable<Thing | null>(null),
    isReady: () => {
      const count = things.signal().length;
      return picture.signal() !== null && count >= MIN_THINGS;
    },
    need: () => STR_NEED,
    write: (_kind, body) => {
      const { content } = savedDrag(body);
      if (content === null) return undefined;
      content.backgrounds.layer_1 = pictureLayer(picture.get());
      writeThings(content, things.get());
      return dragDropBody({ content: dragDropContentToWire(content) });
    },
  };
}

function writeThings(content: DragDropContent, things: readonly Thing[]): void {
  content.items = things.map((thing, i) => {
    // The other way round, so that they don't wait under their right places
    const x = (things.length - i - 0.5) / things.length;
    return {
      sticker: {
        Sprite: {
          image: thing.image,
          transform: transformAt(thing, [x, WAITING_Y]),
          effects: [],
          flip_horizontal: false,
          flip_vertical: false,
          hover_animation: null,
          hidden: null,
        },
      },
      kind: { Interactive: { audio: null, target_transform: transformAt(thing, thing.at.get()) } },
    };
  });
  content.target_areas = things.map((thing) => ({ trace: area(thing.at.get(), "Regular") }));
  // Two of the same picture can go in each other's place
  content.item_targets = things.flatMap((thing, sticker_idx) =>
    things.flatMap((other, trace_idx) => (isSameImage(other.image, thing.image) ? [{ sticker_idx, transform: transformAt(thing, other.at.get()), trace_idx }] : [])),
  );
}

function isSameImage(a: Image, b: Image): boolean {
  return a.id === b.id && a.lib === b.lib && a.kind === b.kind;
}

export function newDrag(): DragEditor {
  return withThings(null, []);
}

export function openDrag({ content }: DragDropModuleData): DragEditor | undefined {
  if (content === null) return undefined;
  const things = content.items.flatMap(({ sticker, kind }): Thing[] => {
    if (!("Sprite" in sticker) || kind === "Static") return [];
    const { image, transform } = sticker.Sprite;
    const [x, y] = (kind.Interactive.target_transform ?? transform).translation;
    return [{ image, at: createMutable<Point>([x + 0.5, y + 0.5]), scale: createMutable(transform.scale[0]) }];
  });
  return withThings(readPicture(content.backgrounds), things);
}

function savedDrag(body: Body | null): DragDropModuleData {
  const value = body === null ? undefined : bodyToBodyByKind(body);
  if (value?.kind === "DragDrop" && value.data.content !== null) return structuredClone(value.data);
  return dragDropBodyExt.newWithModeAndTheme("SceneBuilder", "Jigzi");
}

// Legacy behavior: the place comes from the number of things, so after one is removed a new one can lie on another
// (frontend/apps/crates/entry/kids/src/kidzone/studio/drag.rs:108, PB-Q-kids-studio-11).
export function addThing(editor: DragEditor, studio: Studio, image: Image): void {
  const things = editor.things.get();
  const thing: Thing = { image, at: createMutable<Point>([0.17 + things.length * 0.13, 0.3]), scale: createMutable(0.5) };
  editor.chosen.set(thing);
  editor.things.set([...things, thing]);
  change(studio);
}

export function removeThing(editor: DragEditor, studio: Studio, thing: Thing): void {
  editor.things.set(editor.things.get().filter((other) => other !== thing));
  editor.chosen.set(null);
  change(studio);
}

/** The picture is on the screen, so its own size is known: makes it fit its box in the player. */
export function fitThing(thing: Thing, studio: Studio, width: number, height: number): void {
  if (width <= 0 || height <= 0) return;
  const scale = Math.min((SIZE[0] * STAGE[0]) / width, (SIZE[1] * STAGE[1]) / height);
  if (Math.abs(thing.scale.replace(scale) - scale) > 1e-6) change(studio);
}
