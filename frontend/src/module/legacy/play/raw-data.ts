// Reads the module data that the editor's preview sends to the frame (legacy::ModuleData).
// Consumers: index.ts. Cases: raw-data.test.ts.
import { tryDecode, type LegacyModuleData, type Result } from "../../../contract/index";
import { readField, readString, type Read } from "../../shell/play/raw-data";

const moduleData: Read<LegacyModuleData> = (value) => ({
  game_id: readField(value, "game_id", readString),
  slide_id: readField(value, "slide_id", readString),
});

export function decodeRaw(value: unknown): Result<LegacyModuleData, string> {
  return tryDecode({ decode: moduleData }, value, "0.3.1");
}
