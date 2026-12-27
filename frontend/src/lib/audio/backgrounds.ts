// The background music that a JIG can have. Consumers: the editor's settings of a JIG, and the MCP server (backend/mcp).
import type { AudioBackground } from "../../contract/index";

/** AudioBackground::variants: all but the legacy ones (shared/rust/src/domain/jig.rs). */
export const AUDIO_BACKGROUNDS = [
  "funForKids", "dancingHappy", "jigzi1", "jigzi2", "jigzi3", "awestruck", "bayBounce", "calmAndReflective",
  "dayWithoutRain", "destinationFreedom", "futureMemories", "happyInstrumental", "happyWhistle", "kidsInstrumental",
  "partyKids", "rhythmKids", "sunKissed",
] as const satisfies readonly AudioBackground[];
