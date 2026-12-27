// The state of an Alef-Bet Wheel play.
//
// Consumers: base.tsx, ../index.ts. Cases: ../index.test.ts.
import { unwrapJi } from "../../../../../lib/crash";
import { createWheelPlay, type WheelPlay } from "../../../../groups/wheel/play/base";
import type { InitFromRawArgs } from "../../../../shell/play/entry/state";
import type { RawData } from "../../body";
import { createGame, type Game } from "../../game/state";

export type Base = WheelPlay<Game>;

export function createBase(args: InitFromRawArgs<RawData>): Base {
  const content = unwrapJi(args.raw.content);
  return createWheelPlay(args, content.base, (env) => createGame(content, env));
}
