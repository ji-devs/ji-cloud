// A JIG opened with a play code: asks for a name when the teacher wants scores, then plays
// (frontend/apps/crates/entry/kids/src/play_code/state.rs).
//
// Owns: PlayCode, openPlayCode, playerUrl. Consumers: play-code.tsx, pages/kids/kidzone.
// Cases: router.test.tsx.
import type { JigId, JigPlayerSettings, PlayerSessionInstanceResponse } from "../../../contract/index";
import { api } from "../../../lib/api";
import { createMutable, type Mutable } from "../../../lib/mutable";

export interface PlayCode {
  readonly id: JigId;
  readonly settings: JigPlayerSettings;
  readonly shareUrl: string;
  /** Asks who is playing, for a teacher who wants scores. */
  readonly askName: boolean;
  /** The name once Play is pressed. */
  readonly name: Mutable<string | null>;
}

export function createPlayCode({ jigId, settings, shareUrl }: PlayerSessionInstanceResponse, askName: boolean): PlayCode {
  return { id: jigId, settings, shareUrl, askName, name: createMutable<string | null>(null) };
}

/**
 * Starts a play with a code; null when it isn't a play code that works.
 *
 * Legacy behavior: any answer that is no session counts as a code that does not work, also one that cannot be read, and
 * without a connection it is a crash (frontend/apps/crates/entry/kids/src/play_code/state.rs:33-43, PB-Q-kids-14,
 * PB-Q-kids-09).
 */
export async function openPlayCode(code: number): Promise<PlayCode | null> {
  const { result } = await api.noAuthStatus("jig.codes.instance.Create", {}, { code });
  return result.ok ? createPlayCode(result.value, result.value.settings.scoring) : null;
}

/** The player's address, with the student's name in its hash. */
export function playerUrl(shareUrl: string, name: string | null): string {
  // External contract: the JIG player reads players_name from the hash (pages/asset/play).
  return name === null ? shareUrl : `${shareUrl}#players_name=${encodeURIComponent(name)}`;
}
