// Reads the Dig Site data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/dig_site.rs as serde-wasm-bindgen 0.3.1 reads it.
// Consumers: index.ts. Cases: player.test.tsx.
import type { DigSiteArtifact, DigSiteContent, DigSiteLandscape, DigSitePeriod, DigSitePlaySettings, DigSiteStarter } from "../../../../contract/index";
import { DIG_SITE_STEPS } from "../../../../lib/module-body/dig-site";
import {
  rawDecoder,
  readAudio,
  readBool,
  readEditorState,
  readField,
  readImage,
  readList,
  readModuleAssist,
  readOneOf,
  readOption,
  readString,
  readThemeId,
  readU8,
  readUuid,
  type Read,
} from "../../../shell/play/raw-data";

const STARTERS: readonly DigSiteStarter[] = ["SecondTemple", "FirstTemple", "AncientEgypt", "Own"];
const LANDSCAPES: readonly DigSiteLandscape[] = ["JerusalemUnderground", "Desert", "Hills", "Coast"];

const readPeriod: Read<DigSitePeriod> = (value) => ({
  name: readField(value, "name", readString),
  dates: readField(value, "dates", readString),
  location: readField(value, "location", readString),
  landscape: readField(value, "landscape", readOneOf(LANDSCAPES)),
});

const readArtifact: Read<DigSiteArtifact> = (value) => ({
  id: readField(value, "id", readUuid),
  name: readField(value, "name", readString),
  info: readField(value, "info", readString),
  model: readField(value, "model", readOption(readString)),
  image: readField(value, "image", readOption(readImage)),
  audio: readField(value, "audio", readOption(readAudio)),
});

const readPlaySettings: Read<DigSitePlaySettings> = (value) => ({
  grid_size: readField(value, "grid_size", readU8),
  artifacts_per_round: readField(value, "artifacts_per_round", readU8),
  listen_to_end: readField(value, "listen_to_end", readBool),
  show_text: readField(value, "show_text", readBool),
});

export const decodeRaw: ReturnType<typeof rawDecoder<DigSiteContent>> = rawDecoder((value) => ({
  editor_state: readField(value, "editor_state", readEditorState(DIG_SITE_STEPS.list)),
  theme: readField(value, "theme", readThemeId),
  instructions: readField(value, "instructions", readModuleAssist),
  starter: readField(value, "starter", readOneOf(STARTERS)),
  period: readField(value, "period", readPeriod),
  artifacts: readField(value, "artifacts", readList(readArtifact)),
  play_settings: readField(value, "play_settings", readPlaySettings),
}));
