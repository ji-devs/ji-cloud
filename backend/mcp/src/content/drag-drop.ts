// Drag & Drop: texts and pictures to drag to their areas.
import * as z from "zod/v4";
import {
  dragDropContentToWire,
  type DragDropContent,
  type DragDropMode,
  type DragDropPlaySettingsHint,
  type Item,
  type TargetArea,
  type TargetTransform,
  type Transform,
} from "../../../../frontend/src/contract/index";
import { dragDropBodyExt, isInteractive } from "../../../../frontend/src/lib/module-body/drag-drop";
import { stickerTransform } from "../../../../frontend/src/lib/module-body/design";
import { ToolError } from "../errors";
import { readRecording, recordingField, writeRecording } from "../recordings";
import { BACKGROUND_FIELDS, elementSchema, readBackgrounds, readElement, savedAt, writeBackgrounds, writeElement } from "./elements";
import { COMMON_FIELDS, defineKind, modeNames, namesOf, readAssist, seconds, writeAssist } from "./kind";
import { areaBox, areaSchema, readArea, readPlace, writeArea, writePlace, x, y, type AreaInput } from "./stage";

const HINTS = { none: "None", highlight: "Highlight" } as const satisfies Record<string, DragDropPlaySettingsHint>;
const hints = namesOf<keyof typeof HINTS, DragDropPlaySettingsHint>(HINTS);
const modes = modeNames<DragDropMode>(dragDropBodyExt.modes);

const spotSchema = z.strictObject({ area: z.int().min(0), x, y });
const itemSchema = z.strictObject({
  ...elementSchema.shape,
  areas: z.array(z.int().min(0)).max(40).optional(),
  spots: z.array(spotSchema).max(40).optional(),
  recording: recordingField,
});
type ItemInput = z.infer<typeof itemSchema>;

const isMoved = ({ x, y, width, height, shape }: AreaInput): boolean => [x, y, width, height, shape].some((value) => value !== undefined);
const isRedrawn = (item: ItemInput): boolean => item.from === undefined || [item.text, item.parts, item.font, item.image, item.width, item.height, item.fontSize, item.style].some((value) => value !== undefined);

/** Where an item lands in an area: beside the others that belong there, in rows. */
function spotIn(area: TargetArea, place: number, count: number, from: Transform): Transform {
  const { x: middleX, y: middleY, width, height } = areaBox(area.trace);
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  const [column, row] = [place % columns, Math.floor(place / columns)];
  return {
    ...from,
    // From the middle of the stage
    translation: [middleX - width / 2 + (width * (column + 0.5)) / columns - 0.5, middleY - height / 2 + (height * (row + 0.5)) / rows - 0.5, 0],
  };
}

/** Which item belongs in which area, and where it lands there. An older activity only says where: that's in the area it's on. */
function targetsOf({ item_targets = [], items, target_areas }: DragDropContent): readonly TargetTransform[] {
  if (item_targets.length > 0) return item_targets;
  return items.flatMap(({ kind }, sticker_idx) => {
    const transform = isInteractive(kind) ? kind.Interactive.target_transform : null;
    if (transform === null) return [];
    const [atX, atY] = [transform.translation[0] + 0.5, transform.translation[1] + 0.5];
    const trace_idx = target_areas.findIndex(({ trace }) => {
      const box = areaBox(trace);
      return Math.abs(atX - box.x) <= box.width / 2 && Math.abs(atY - box.y) <= box.height / 2;
    });
    return trace_idx === -1 ? [] : [{ sticker_idx, trace_idx, transform }];
  });
}

/** The areas of an item, by their new numbers. One that is kept belongs where it did, unless the app says otherwise. */
function areasOf(item: ItemInput, areas: readonly AreaInput[], savedTargets: readonly TargetTransform[]): readonly number[] {
  if (item.areas !== undefined || item.from === undefined) return item.areas ?? [];
  const saved = savedTargets.filter(({ sticker_idx }) => sticker_idx === item.from);
  const now = saved.map(({ trace_idx }) => areas.findIndex(({ from }) => from === trace_idx)).filter((at) => at !== -1);
  if (saved.length > 0 && now.length === 0) throw new ToolError(`The item with \`from\`: ${item.from} belonged in an area that you left out. Give its new \`areas\`, or [] for one that stays where it is.`);
  return now;
}

const allOf = (saved: readonly unknown[]): { from: number }[] => saved.map((_, from) => ({ from }));

async function writeItems(content: DragDropContent, items: readonly ItemInput[], areas: readonly AreaInput[]): Promise<void> {
  const { items: savedItems, target_areas: savedAreas } = content;
  const savedTargets = targetsOf(content);
  const areasOfItems = items.map((item) => areasOf(item, areas, savedTargets));
  checkItems(areasOfItems, areas);
  const newAreas = areas.map((area): TargetArea => {
    if (area.from === undefined && (area.x === undefined || area.y === undefined)) throw new ToolError("Each area needs `x` and `y`, the place of its middle.");
    return { trace: writeArea(area, "Regular", savedAt(savedAreas, area.from, "area")?.trace) };
  });
  const newItems = await Promise.all(
    items.map(async (item, i): Promise<Item> => {
      const saved = savedAt(savedItems, item.from, "item");
      const { areas: _areas, spots, recording, ...element } = item;
      const stray = spots?.find(({ area }) => !areasOfItems[i]?.includes(area));
      if (stray !== undefined) throw new ToolError(`An item has a spot in area ${stray.area}, but doesn't belong there: its \`areas\` don't have that number.`);
      const sticker = await writeElement(element, saved?.sticker, content.theme);
      const wasInteractive = saved !== undefined && isInteractive(saved.kind) ? saved.kind.Interactive : undefined;
      const hadNoArea = !savedTargets.some(({ sticker_idx }) => sticker_idx === item.from);
      const isDragged = areasOfItems[i]?.length || (wasInteractive !== undefined && (item.areas === undefined || hadNoArea));
      if (!isDragged && recording != null) throw new ToolError("Only an item that students can drag has a `recording`. Give it `areas`, or put the recording on another item.");
      return { sticker, kind: isDragged ? { Interactive: { audio: await writeRecording(wasInteractive?.audio ?? null, recording), target_transform: null } } : "Static" };
    }),
  );
  const targets = newAreas.flatMap((area, trace_idx) => {
    const here = areasOfItems.flatMap((numbers, i) => (numbers.includes(trace_idx) ? [i] : []));
    return here.flatMap((sticker_idx, place): TargetTransform[] => {
      const [item, input, sticker] = [items[sticker_idx], areas[trace_idx], newItems[sticker_idx]?.sticker];
      if (item === undefined || input === undefined || sticker === undefined) return [];
      // A spot that the person chose stays
      const kept = isRedrawn(item) || isMoved(input) ? undefined : savedTargets.find((target) => target.sticker_idx === item.from && target.trace_idx === input.from);
      const spot = item.spots?.find(({ area }) => area === trace_idx);
      if (spot !== undefined) return [{ sticker_idx, trace_idx, transform: writePlace(kept?.transform ?? stickerTransform(sticker), { x: spot.x, y: spot.y }) }];
      return [{ sticker_idx, trace_idx, transform: kept?.transform ?? spotIn(area, place, here.length, stickerTransform(sticker)) }];
    });
  });
  for (const [i, { kind }] of newItems.entries()) {
    if (isInteractive(kind)) kind.Interactive.target_transform = targets.find(({ sticker_idx }) => sticker_idx === i)?.transform ?? null;
  }
  content.items = newItems;
  content.target_areas = newAreas;
  content.item_targets = targets;
}

function checkItems(areasOfItems: readonly (readonly number[])[], areas: readonly AreaInput[]): void {
  const missing = areasOfItems.flat().find((area) => area >= areas.length);
  if (missing !== undefined) throw new ToolError(`An item belongs to area ${missing}, but there are ${areas.length} areas. The first is 0.`);
  if (areasOfItems.flat().length === 0) throw new ToolError("At least one item needs `areas`: the numbers of the areas where it belongs.");
}

function readTargets(targets: readonly TargetTransform[], item: number): object {
  const own = targets.filter(({ sticker_idx }) => sticker_idx === item);
  return {
    areas: own.map(({ trace_idx }) => trace_idx),
    spots: own.map(({ trace_idx, transform }) => {
      const place = readPlace(transform);
      return { area: trace_idx, x: place.x, y: place.y };
    }),
  };
}

export const dragAndDrop = defineKind({
  ext: { ...dragDropBodyExt, asBody: (raw) => dragDropBodyExt.asBody({ content: raw.content === null ? null : dragDropContentToWire(raw.content) }) },
  schema: z.strictObject({
    ...COMMON_FIELDS,
    ...BACKGROUND_FIELDS,
    mode: modes.schema.optional(),
    items: z.array(itemSchema).max(60).optional(),
    areas: z.array(areaSchema).max(40).optional(),
    hint: hints.schema.optional(),
    timeLimit: seconds.min(5).nullable().optional(),
  }),
  modeOf: ({ mode }) => modes.mode(mode, "Sorting"),
  apply: async (content, input, isNew) => {
    content.mode = modes.mode(input.mode, content.mode);
    content.instructions = await writeAssist(content.instructions, "instructions", input);
    content.feedback = await writeAssist(content.feedback, "feedback", input);
    content.backgrounds = writeBackgrounds(content.backgrounds, input);
    const { items, areas } = input;
    if (isNew && (items === undefined || areas === undefined)) throw new ToolError("Give both `items` and `areas`: the items name the areas by their numbers.");
    if (items !== undefined || areas !== undefined) await writeItems(content, items ?? allOf(content.items), areas ?? allOf(content.target_areas));
    if (input.hint !== undefined) content.play_settings.hint = HINTS[input.hint];
    if (input.timeLimit !== undefined) content.play_settings.time_limit = input.timeLimit;
  },
  read: async (content) => {
    const { instructions, feedback, backgrounds, items, target_areas, mode, play_settings } = content;
    const targets = targetsOf(content);
    return {
      ...readAssist("instructions", instructions),
      ...readAssist("feedback", feedback),
      ...readBackgrounds(backgrounds),
      mode: dragDropBodyExt.modes.asStrId(mode),
      items: await Promise.all(
        items.map(async ({ sticker, kind }, i) => ({ ...(await readElement(sticker, i)), ...(isInteractive(kind) ? { ...readTargets(targets, i), ...readRecording(kind.Interactive.audio) } : {}) })),
      ),
      areas: target_areas.map(({ trace }, i) => readArea(trace, i)),
      hint: hints.name(play_settings.hint),
      timeLimit: play_settings.time_limit,
    };
  },
});
