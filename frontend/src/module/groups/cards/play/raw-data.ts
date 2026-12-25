// Reads the module data of a card module out of the message the editor's preview sends.
//
// Owns: from_value::<ModuleData> of serde-wasm-bindgen 0.3.1 for the four card kinds, made of the readers of
// module/shell/play/raw-data.ts (the receiver "module-player-raw:<kind>" of contract/wire/fixtures/receivers.json); the kind reads its own player settings.
// The result has the API's form (None is null). Rules of that version: an absent key reads as undefined, so an Option
// becomes None and a missing required field, one with #[serde(default)] included, refuses the message.
// Legacy behavior: components/src/module/_common/play/entry/dom.rs:114 (PB-T032-001): the sender leaves out an empty
// question_ids, so only the data of an Assess & Review JIG is accepted.
// Consumers: PlayKind.decodeRaw of the card kinds. Cases: raw-data.test.ts.
import type { CardContent, CardPair, CardsBaseContent, CardsCard, Result } from "../../../../contract/index";
import { CARDS_MODES, CARDS_STEPS, type CardsModuleData } from "../../../../lib/module-body/cards";
import {
  rawDecoder,
  readAudio,
  readBackground,
  readEditorState,
  readField,
  readImage,
  readItems,
  readList,
  readModuleAssist,
  readOneOf,
  readOption,
  readString,
  readThemeId,
  readUuid,
  readVariant,
  refuse,
  type Read,
} from "../../../shell/play/raw-data";

/** For the kinds' player settings. */
export { readBool, readField, readOption, readU32 } from "../../../shell/play/raw-data";

const cardContent: Read<CardContent> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "Text") return { Text: readString(content) };
  return name === "Image" ? { Image: readOption(readImage)(content) } : refuse("Text, Image");
};

const card: Read<CardsCard> = (value) => ({
  audio: readField(value, "audio", readOption(readAudio)),
  card_content: readField(value, "card_content", cardContent),
});

const cardPair: Read<CardPair> = (value) => {
  const [first, second] = readItems(value, 2);
  return [card(first), card(second)];
};

const baseContent: Read<CardsBaseContent> = (value) => ({
  editor_state: readField(value, "editor_state", readEditorState(CARDS_STEPS.list)),
  instructions: readField(value, "instructions", readModuleAssist),
  feedback: readField(value, "feedback", readModuleAssist),
  mode: readField(value, "mode", readOneOf(CARDS_MODES.list)),
  pairs: readField(value, "pairs", readList(cardPair)),
  theme: readField(value, "theme", readThemeId),
  background: readField(value, "background", readOption(readBackground)),
  question_ids: readField(value, "question_ids", readList(readUuid)),
});

/** The kind's decodeRaw, given how it reads its player settings. */
export function cardsRawDecoder<Settings>(settings: Read<Settings>): (value: unknown) => Result<CardsModuleData<Settings>, string> {
  return rawDecoder((content) => ({ base: readField(content, "base", baseContent), player_settings: readField(content, "player_settings", settings) }));
}
