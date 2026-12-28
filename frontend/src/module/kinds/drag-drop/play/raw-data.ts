// Reads the Drag & Drop data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/drag_drop.rs as serde-wasm-bindgen 0.3.1 reads it.
// Legacy behavior: components/src/module/_common/play/entry/dom.rs:114 (PB-T032-001): the sender leaves out an empty
// item_targets, and a message without it is refused, so the preview of such a module never loads.
// Consumers: index.ts. Cases: raw-data.test.ts; the payload case module-player-raw:drag-drop.
import type { DragDropItemKind, DragDropModuleData, Item, TargetTransform } from "../../../../contract/index";
import { DRAG_DROP_MODES, DRAG_DROP_STEPS } from "../../../../lib/module-body/drag-drop";
import {
  rawDecoder,
  readAudio,
  readBackgrounds,
  readEditorState,
  readField,
  readList,
  readModuleAssist,
  readOneOf,
  readOption,
  readSticker,
  readThemeId,
  readTrace,
  readTransform,
  readU32,
  readVariant,
  refuse,
  type Read,
} from "../../../shell/play/raw-data";

const itemKind: Read<DragDropItemKind> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "Static") return (content ?? null) === null ? "Static" : refuse("unit");
  if (name !== "Interactive") return refuse("Static, Interactive");
  return {
    Interactive: {
      audio: readField(content, "audio", readOption(readAudio)),
      target_transform: readField(content, "target_transform", readOption(readTransform)),
    },
  };
};

const item: Read<Item> = (value) => ({ sticker: readField(value, "sticker", readSticker), kind: readField(value, "kind", itemKind) });

const target: Read<TargetTransform> = (value) => ({
  sticker_idx: readField(value, "sticker_idx", readU32),
  transform: readField(value, "transform", readTransform),
  trace_idx: readField(value, "trace_idx", readU32),
});

export const decodeRaw: (value: unknown) => ReturnType<ReturnType<typeof rawDecoder<NonNullable<DragDropModuleData["content"]>>>> = rawDecoder(
  (value) => ({
    instructions: readField(value, "instructions", readModuleAssist),
    theme: readField(value, "theme", readThemeId),
    backgrounds: readField(value, "backgrounds", readBackgrounds),
    items: readField(value, "items", readList(item)),
    item_targets: readField(value, "item_targets", readList(target)),
    editor_state: readField(value, "editor_state", readEditorState(DRAG_DROP_STEPS.list)),
    mode: readField(value, "mode", readOneOf(DRAG_DROP_MODES.list)),
    target_areas: readField(value, "target_areas", readList((area) => ({ trace: readField(area, "trace", readTrace) }))),
    play_settings: readField(value, "play_settings", (settings) => ({
      time_limit: readField(settings, "time_limit", readOption(readU32)),
      hint: readField(settings, "hint", readOneOf(["None", "Highlight"] as const)),
    })),
    feedback: readField(value, "feedback", readModuleAssist),
  }),
);
