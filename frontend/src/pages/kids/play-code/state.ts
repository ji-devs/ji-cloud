// A JIG opened with a play code: asks for a name when the teacher wants scores, then plays
// (frontend/apps/crates/entry/kids/src/play_code/state.rs).
//
// Owns: PlayCode, openPlayCode, playerUrl. Consumers: play-code.tsx, pages/kids/kidzone.
// Cases: router.test.tsx.
import type { JigId, PlayerSessionInstanceResponse, Result } from "../../../contract/index";
import { api } from "../../../lib/api";
import { createMutable, type Mutable } from "../../../lib/mutable";

export interface PlayCode {
  readonly id: JigId;
  readonly shareUrl: string;
  /** Asks who is playing, for a teacher who wants scores. */
  readonly askName: boolean;
  /** The name once Play is pressed. */
  readonly name: Mutable<string | null>;
}

export function createPlayCode({ jigId, shareUrl }: PlayerSessionInstanceResponse, askName: boolean): PlayCode {
  return { id: jigId, shareUrl, askName, name: createMutable<string | null>(null) };
}

/** Starts a play with a code. "Wrong" when it isn't a play code that works. */
export async function openPlayCode(code: number): Promise<Result<PlayCode, "Wrong" | "Failed">> {
  const { result, status } = await api.noAuthStatus("jig.codes.instance.Create", {}, { code });
  if (result.ok) return { ok: true, value: createPlayCode(result.value, result.value.settings.scoring) };
  return { ok: false, error: status >= 400 && status < 500 ? "Wrong" : "Failed" };
}

/** The player's address, with the student's name in its hash. */
export function playerUrl(shareUrl: string, name: string | null): string {
  // External contract: the JIG player reads players_name from the hash (pages/asset/play).
  return name === null ? shareUrl : `${shareUrl}#players_name=${encodeURIComponent(name)}`;
}
