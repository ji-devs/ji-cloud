// Recordings and other sounds, as the tools name them. Activities save them as an id.
import * as z from "zod/v4";
import type { Audio } from "../../../frontend/src/contract/index";
import { audioLibUrl } from "../../../frontend/src/lib/path";
import { ToolError } from "./errors";

const ID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const REF = new RegExp(`^(Global|User|Web)/(${ID})\\.mp3$`);
const REFS = new RegExp(`"(?:Global|User|Web)/${ID}\\.mp3"`, "g");
const TIMEOUT_MS = 10_000;

/** Such as "User/3f2b….mp3". */
export const recordingRef = ({ id, lib }: Audio): string => `${lib}/${id}.mp3`;

export function parseRecordingRef(ref: string): Audio {
  const [, lib, id] = REF.exec(ref) ?? [];
  if ((lib !== "Global" && lib !== "User" && lib !== "Web") || id === undefined) {
    throw new ToolError(`"${ref}" is not a recording. Use the \`recording\` that the upload or get_activity gave, exactly as it is there. start_audio_upload uploads an MP3 file.`);
  }
  return { id, lib };
}

/** Where it can be heard and downloaded, without a sign-in. */
const recordingUrl = ({ id, lib }: Audio): string => audioLibUrl(lib, id);

/** The addresses of the recordings that are named anywhere in `content`. */
export function recordingUrls(content: object): Readonly<Record<string, string>> {
  const refs = JSON.stringify(content).match(REFS) ?? [];
  return Object.fromEntries(refs.map((quoted) => quoted.slice(1, -1)).map((ref) => [ref, recordingUrl(parseRecordingRef(ref))]));
}

/** The name of a recording, or null for none. */
export const recordingField = z.string().nullable().optional();

/** What is saved now. A recording says what its text says, so another text loses it, unless the app names one with it. */
export async function writeRecording(saved: Audio | null, input: string | null | undefined, isSameText = true): Promise<Audio | null> {
  if (input === undefined) return isSameText ? saved : null;
  if (input === null) return null;
  if (saved !== null && recordingRef(saved) === input) return saved;
  const audio = parseRecordingRef(input);
  const response = await fetch(recordingUrl(audio), { method: "HEAD", signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => undefined);
  if (response === undefined || response.status >= 500) throw new ToolError(`The recording ${input} can't be read right now. Try again in a minute.`);
  if (!response.ok) throw new ToolError(`The recording ${input} doesn't exist.`);
  return audio;
}

/** Names the recording, if there is one. */
export const readRecording = (audio: Audio | null | undefined, name = "recording"): object =>
  audio === null || audio === undefined ? {} : { [name]: recordingRef(audio) };
