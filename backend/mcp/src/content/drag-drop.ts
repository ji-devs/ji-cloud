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
import { BACKGROUND_FIELDS, elementSchema, readBackgrounds, readElement, savedAt, writeBackgrounds, writeElement } from "./elements";
import { COMMON_FIELDS, defineKind, modeNames, namesOf, readAssist, seconds, writeAssist } from "./kind";
import { areaBox, areaSchema, readArea, writeArea, type AreaInput } from "./stage";

const HINTS = { none: "None", highlight: "Highlight" } as const satisfies Record<string, DragDropPlaySettingsHint>;
const hints = namesOf<keyof typeof HINTS, DragDropPlaySettingsHint>(HINTS);
const modes = modeNames<DragDropMode>(dragDropBodyExt.modes);

const itemSchema = z.strictObject({ ...elementSchema.shape, areas: z.array(z.int().min(0)).max(40).optional() });
type ItemInput = z.infer<typeof itemSchema>;

const isMoved = ({ x, y, width, height, shape }: AreaInput): boolean => [x, y, width, height, shape].some((value) => value !== undefined);
const isRedrawn = (item: ItemInput): boolean => item.from === undefined || [item.text, item.image, item.width, item.height, item.fontSize, item.style].some((value) => value !== undefined);

/** Where an item lands in an area: beside the others that belong there, in rows. */
function spotIn(area: TargetArea, place: number, count: number, from: Transform): Transform {
  const { x, y, width, height } = areaBox(area.trace);
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  const [column, row] = [place % columns, Math.floor(place / columns)];
  return {
    ...from,
    // From the middle of the stage
    translation: [x - width / 2 + (width * (column + 0.5)) / columns - 0.5, y - height / 2 + (height * (row + 0.5)) / rows - 0.5, 0],
  };
}

async function writeItems(content: DragDropContent, items: readonly ItemInput[], areas: readonly AreaInput[]): Promise<void> {
  const { items: savedItems, target_areas: savedAreas, item_targets: savedTargets = [] } = content;
  const newAreas = areas.map((area): TargetArea => {
    if (area.from === undefined && (area.x === undefined || area.y === undefined)) throw new ToolError("Each area needs `x` and `y`, the place of its middle.");
    return { trace: writeArea(area, "Regular", savedAt(savedAreas, area.from, "area")?.trace) };
  });
  const newItems = await Promise.all(
    items.map(async (item): Promise<Item> => {
      const saved = savedAt(savedItems, item.from, "item");
      const { areas: _areas, ...element } = item;
      const sticker = await writeElement(element, saved?.sticker, content.theme);
      const audio = saved !== undefined && isInteractive(saved.kind) ? saved.kind.Interactive.audio : null;
      return { sticker, kind: item.areas?.length ? { Interactive: { audio, target_transform: null } } : "Static" };
    }),
  );
  const targets = newAreas.flatMap((area, trace_idx) => {
    const here = items.flatMap((item, i) => (item.areas?.includes(trace_idx) ? [i] : []));
    return here.flatMap((sticker_idx, place): TargetTransform[] => {
      const [item, input, sticker] = [items[sticker_idx], areas[trace_idx], newItems[sticker_idx]?.sticker];
      if (item === undefined || input === undefined || sticker === undefined) return [];
      // A spot that the person chose stays
      const kept = isRedrawn(item) || isMoved(input) ? undefined : savedTargets.find((target) => target.sticker_idx === item.from && target.trace_idx === input.from);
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

function checkItems(items: readonly ItemInput[], areas: readonly AreaInput[]): void {
  const missing = items.flatMap((item) => item.areas ?? []).find((area) => area >= areas.length);
  if (missing !== undefined) throw new ToolError(`An item belongs to area ${missing}, but there are ${areas.length} areas. The first is 0.`);
  if (!items.some((item) => item.areas?.length)) throw new ToolError("At least one item needs `areas`: the numbers of the areas where it belongs.");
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
  apply: async (content, input) => {
    content.mode = modes.mode(input.mode, content.mode);
    content.instructions = writeAssist(content.instructions, input.instructions);
    content.feedback = writeAssist(content.feedback, input.feedback);
    content.backgrounds = writeBackgrounds(content.backgrounds, input);
    const { items, areas } = input;
    if ((items === undefined) !== (areas === undefined)) throw new ToolError("Give `items` and `areas` together: the items name the areas by their numbers.");
    if (items !== undefined && areas !== undefined) {
      checkItems(items, areas);
      await writeItems(content, items, areas);
    }
    if (input.hint !== undefined) content.play_settings.hint = HINTS[input.hint];
    if (input.timeLimit !== undefined) content.play_settings.time_limit = input.timeLimit;
  },
  read: async ({ instructions, feedback, backgrounds, items, item_targets = [], target_areas, mode, play_settings }) => ({
    ...readAssist("instructions", instructions),
    ...readAssist("feedback", feedback),
    ...readBackgrounds(backgrounds),
    mode: dragDropBodyExt.modes.asStrId(mode),
    items: await Promise.all(
      items.map(async ({ sticker, kind }, i) => ({
        ...(await readElement(sticker, i)),
        ...(isInteractive(kind) ? { areas: item_targets.filter(({ sticker_idx }) => sticker_idx === i).map(({ trace_idx }) => trace_idx) } : {}),
        ...(isInteractive(kind) && kind.Interactive.audio !== null ? { hasRecording: true } : {}),
      })),
    ),
    areas: target_areas.map(({ trace }, i) => readArea(trace, i)),
    hint: hints.name(play_settings.hint),
    timeLimit: play_settings.time_limit,
  }),
});
