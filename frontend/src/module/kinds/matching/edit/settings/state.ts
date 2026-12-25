// The base of the Matching editor, with the settings it shares with Card Quiz (groups/cards/edit/kind/settings/state.ts).
//
// Owns: the Base alias of entry/module/matching/edit/src/state.rs.
// Consumers: ../state.ts, ./main, ./sidebar. Cases: none of its own.
import type { RoundsExtra } from "../../../../groups/cards/edit/kind/settings/state";
import type { CardsBase } from "../../../../groups/cards/edit/state";
import type { RawData } from "../../body";

export type Base = CardsBase<RawData, RoundsExtra>;
